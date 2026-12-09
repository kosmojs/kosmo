#!/usr/bin/env -S node --enable-source-maps --no-warnings=ExperimentalWarning

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { styleText } from "node:util";

import { createJiti } from "jiti";

import { defaults } from "@kosmojs/core";

import {
  assertCommand,
  assertFolderName,
  compareDependencies,
  loadPackageJson,
  packageManager,
  parseCLIArgs,
  printMessage,
  printUsage,
  reportError,
  resolveMode,
  scanConfigFiles,
} from "./base";
import {
  createSourceFolder,
  prepareSourceFolder,
  readFolderOptions,
} from "./factory";
import { runFactory } from "./run";
import { supervise } from "./supervisor";

const run = async () => {
  const args = parseCLIArgs();

  if (args.values.help) {
    printUsage();
    process.exit(0);
  }

  const root = process.cwd();
  const jiti = createJiti(root);
  const mode = resolveMode(args.command as never, args.values.mode);

  const packageJson = await loadPackageJson(root);

  assertCommand(args.command);

  if (args.command === "serve" || args.command === "preview") {
    // validated here, so a wrong folder name fails right away,
    // rather than in a worker that would then wait for changes
    const configFiles = await scanConfigFiles(root, args.folderNames);
    return supervise({
      root,
      worker: resolve(import.meta.dirname, "worker.js"),
      mode,
      args: args.original,
      configFiles,
    });
  }

  if (args.command === "folder") {
    const input = Object.keys(args.values).length //
      ? args.values
      : undefined;

    printMessage(styleText("blue", "› Preparing a new source folder"), "intro");

    const name = await assertFolderName(args.values.name);

    const options = await readFolderOptions(name, input);

    await prepareSourceFolder(root, name, input);

    await createSourceFolder(root, options);

    // Using readFile cause import() returns cached content
    const { dependencies, devDependencies } = JSON.parse(
      await readFile(`${root}/package.json`, "utf8"),
    );

    const newDependencies = compareDependencies(packageJson, {
      dependencies,
      devDependencies,
    });

    if (newDependencies.length) {
      const pm = await packageManager();
      printMessage(
        [
          `💡 ${styleText(["bold", "italic", "red"], "New dependencies added: ")}`,
          styleText("dim", newDependencies.map(([, pkg]) => pkg).join(", ")),
          "",
          `📦 ${styleText(["bold", "blueBright"], "Install them before continue: ")}`,
          pm.command("install"),
        ].join("\n"),
        "note",
      );
    }

    printMessage(
      [
        styleText(["green"], `✨ Well done!`),
        styleText(["blue", "bold"], `./${defaults.srcDir}/${options.name}`),
        "is ready to perform",
      ].join(" "),
      "outro",
    );

    return;
  }

  const { runChassis, runTypecheck } = runFactory({
    root,
    packageJson,
    args,
    jiti,
  });

  if (args.command === "typecheck") {
    return runTypecheck();
  }

  if (args.command === "build") {
    return runChassis(args.command, mode);
  }
};

await run().catch(reportError);
