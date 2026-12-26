<script lang="ts">
  import LinkComponent, {
    type LinkProps,
  } from "{{ createImport 'lib' 'components/Link' }}";

  /**
   * Your app's Link wrapper. Add classes, styles, or defaults here;
   * route resolution and framework wiring live in the engine-owned LinkComponent.
   * */
  let props: LinkProps = $props();
</script>

<LinkComponent {...props} />
