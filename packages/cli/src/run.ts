import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { styleText } from "node:util";

import type { Jiti } from "jiti";
import type { ChassisCommand, EngineSignature, ResolvedEntry } from "kosmojs";

import chassis from "@kosmojs/dev/chassis";
import { loadEnvFiles, routesFactory, spinnerFactory } from "@kosmojs/lib";

import {
  type CliArgs,
  checkDependencies,
  loadConfigFile,
  type PackageJSON,
  projectSettingsFactory,
  scanConfigFiles,
} from "./base";

export const runFactory = ({
  root,
  packageJson,
  args,
  jiti,
}: {
  root: string;
  packageJson: PackageJSON;
  args: CliArgs;
  jiti: Jiti;
}) => {
  const runTypecheck = async () => {
    const configFiles =
      args.folderNames.length || !args.rest.length
        ? await scanConfigFiles(root, args.folderNames)
        : [];

    const packageFile = resolve(root, "package.json");
    const require = createRequire(packageFile);
    const pkgFile = require.resolve("typescript/package.json");

    const { default: pkg } = await import(pkgFile, { with: { type: "json" } });

    const tsc = resolve(dirname(pkgFile), pkg.bin.tsc || pkg.bin);

    const runTsc = async (project: string): Promise<string | undefined> => {
      const { error } = await new Promise<{ error?: string }>((resolve) => {
        execFile(
          process.execPath,
          [tsc, "--project", project, "--noEmit", "--pretty"],
          { cwd: dirname(project) },
          (error, stdout) => {
            resolve(error ? { error: stdout } : {});
          },
        );
      });
      return error;
    };

    const mode = "development";
    const projects: Array<[string, boolean]> = [];

    for (const file of configFiles) {
      const { name, config, engines } = await loadConfigFile(file, jiti);

      const envSources = await loadEnvFiles({ root, name, mode, config });

      const projectSettings = projectSettingsFactory(
        root,
        packageJson.kosmo,
        mode,
      );

      const sourceFolder = {
        name,
        config,
        engines,
        envSources,
      };

      const { resolvers } = await routesFactory(projectSettings, sourceFolder);

      const entries: Array<ResolvedEntry> = [];

      for (const { handler } of resolvers.values()) {
        entries.push(await handler());
      }

      for (const engine of engines) {
        const factory = engine.factory(projectSettings, sourceFolder);
        // should run in this exact order, first seed, then watch
        await factory.seed();
        await factory.watch?.(entries);
      }

      projects.push([
        `${dirname(file.replace(root, "."))}/tsconfig.json`,
        "typecheck" in config ? config.typecheck : true,
      ]);
    }

    if (args.rest.includes(".") || !args.rest.length) {
      projects.push(["./tsconfig.json", true]);
    }

    const errors: Array<string> = [];

    const columns = process.stdout.isTTY
      ? Number(process.stdout.columns || 0)
      : 0;

    const delimiter = styleText(
      "dim",
      styleText("gray", Array(columns).fill("·").join("")),
    );

    for (const [project, typecheck] of projects) {
      console.log(delimiter);
      if (typecheck) {
        const spinner = spinnerFactory(project);
        const error = await runTsc(resolve(root, project));
        if (error) {
          errors.push(error);
          spinner.text(styleText(["black", "bgRed"], ` ${project} `));
          spinner.failed();
          console.error(error);
        } else {
          spinner.text(styleText(["black", "bgGreen"], ` ${project} `));
          spinner.succeed();
        }
      } else {
        spinnerFactory(
          `${project} - ${styleText(["black", "bgYellow"], " SKIP ")}`,
        ).succeed();
      }
    }

    if (errors.length) {
      console.log();
      process.exit(1);
    }
  };

  /**
   * Load the given source folders - config, engines, env files -
   * and hand them to the chassis.
   * */
  const runChassis = async <C extends ChassisCommand>(
    command: C,
    mode: string,
  ): ReturnType<typeof chassis<C>> => {
    const configFiles = await scanConfigFiles(root, args.folderNames);

    const projectEngines: Array<EngineSignature> = [];

    const settings = projectSettingsFactory(root, packageJson.kosmo, mode);

    for (const file of configFiles) {
      const { name, config, engines } = await loadConfigFile(file, jiti);

      const envSources = await loadEnvFiles({ root, name, mode, config });

      settings.sourceFolders.push({
        name,
        config,
        engines,
        envSources,
      });

      projectEngines.push(...engines);
    }

    await checkDependencies(packageJson, projectEngines);

    return chassis(command, settings);
  };

  return {
    runTypecheck,
    runChassis,
  };
};
