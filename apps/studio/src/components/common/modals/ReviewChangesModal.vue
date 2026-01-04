<template>
  <portal to="modals">
    <modal
      class="vue-dialog beekeeper-modal review-changes-modal"
      :name="id"
      @opened="opened"
      height="auto"
      :scrollable="true"
    >
      <div v-kbd-trap="true">
        <div class="dialog-content">
          <div class="dialog-c-title">
            Review Changes
          </div>
          <div class="modal-form">
            <p>The following SQL will be executed to apply your changes:</p>
            <div class="sql-preview-container">
              <pre class="sql-preview">{{ sql }}</pre>
              <button
                class="btn btn-flat btn-small copy-btn"
                @click.prevent="copyToClipboard"
                title="Copy to clipboard"
              >
                <i class="material-icons">content_copy</i>
              </button>
            </div>
          </div>
        </div>
        <div class="vue-dialog-buttons">
          <button
            class="btn btn-flat"
            type="button"
            ref="cancelBtn"
            autofocus
            @click.prevent="cancel"
          >
            Cancel
          </button>
          <button
            class="btn btn-primary"
            type="button"
            @click.prevent="confirm"
          >
            Apply Changes
          </button>
        </div>
      </div>
    </modal>
  </portal>
</template>

<script lang="ts">
import Vue from "vue";

export default Vue.extend({
  props: ['id', 'sql'],
  methods: {
    opened() {
      if (this.$refs.cancelBtn) {
        (this.$refs.cancelBtn as HTMLButtonElement).focus()
      }
    },
    confirm() {
      this.$emit('confirm');
      this.$modal.hide(this.id);
    },
    cancel() {
      this.$modal.hide(this.id);
    },
    copyToClipboard() {
      this.$native.clipboard.writeText(this.sql);
      this.$noty.success("SQL copied to clipboard");
    }
  }
});
</script>

<style lang="scss" scoped>
  .sql-preview-container {
    position: relative;
    background: var(--query-editor-bg);
    border: 1px solid var(--border-color);
    border-radius: 4px;
    padding: 1rem;
    margin-top: 1rem;
    max-height: 300px;
    overflow-y: auto;

    .sql-preview {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-all;
      font-family: var(--font-monospace);
      font-size: 0.9rem;
      color: var(--text);
    }

    .copy-btn {
      position: absolute;
      top: 0.5rem;
      right: 0.5rem;
      opacity: 0.7;
      &:hover {
        opacity: 1;
      }
    }
  }
</style>
