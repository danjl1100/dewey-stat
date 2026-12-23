<!--
  One screen: toolbar on top, folder tree, treemap, side panel.

  - Components read and change `state.svelte.ts`, and never talk to each other.
  - Only `api.ts` makes requests.
  - Pure logic (layout, formatting) lives in plain `.ts` files with tests, not in components.
-->
<script lang="ts">
  import FolderTree from "./components/FolderTree.svelte";
  import SidePanel from "./components/SidePanel.svelte";
  import Toolbar from "./components/Toolbar.svelte";
  import Treemap from "./components/Treemap.svelte";
</script>

<Toolbar />
<main>
  <FolderTree />
  <Treemap />
  <SidePanel />
</main>

<style>
  :global(body) {
    margin: 0;
    background: #14171c;
    color: #d8dde6;
    font: 14px system-ui, sans-serif;
  }
  main {
    display: grid;
    grid-template-columns: 1fr 2fr 1fr;
  }
</style>
