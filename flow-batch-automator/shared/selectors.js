/**
 * Centralized Google Flow DOM selectors and regex matchers.
 * Targets Angular Material / CDK overlays and Flow composer components.
 */

export const SELECTORS = Object.freeze({
  // Composer root & prompt editor
  PROMPT_BOX: '.base-prompt-box',
  PROMPT_EDITOR: 'flow-rich-text-editor .ProseMirror[contenteditable="true"], .ProseMirror[contenteditable="true"]',
  CLEAR_PROMPT_BTN: 'button[aria-label="Clear prompt"]',
  START_GENERATION_BTN: 'button[aria-label="Start generation"], flow-generate-icon-button button[type="submit"]',

  // Settings panel
  SETTINGS_TRIGGER: 'button[aria-label="Settings trigger"], button.settings-trigger-button',
  SETTINGS_PANEL: 'flow-prompt-box-settings',

  // Asset picker & uploads
  ADD_INGREDIENTS_BTN: 'button[aria-label="Add ingredients to the prompt box"], flow-add-menu button.add-menu-trigger',
  FRAME_TRIGGER_BTN: '.frame-trigger button',
  PICKER_POPOVER: 'flow-add-menu-popover-content, .mobile-add-menu-container',
  PICKER_SEARCH_INPUT: 'input[aria-label="Search assets"], input.search-input',
  ASSET_ITEM: 'button.asset-item',
  ASSET_TITLE: '.asset-title',
  ASSET_TYPE_SUBTITLE: '.type-subtitle',
  ADD_TO_PROMPT_BTN: 'button.detail-add-to-prompt-btn',
  UPLOAD_TARGET_INPUT: 'input[type="file"][data-fba-upload-target]',

  // Ingredient bar (attached chips)
  INGREDIENT_BAR: 'flow-ingredient-bar',
  INGREDIENT_CHIP_BTN: 'flow-ingredient-bar button.chip-container',
  INGREDIENT_CHIP_IMG: 'flow-ingredient-bar img.chip-image, flow-ingredient-bar flow-image-ingredient-chip img',
  INGREDIENT_CHIP_ALL: 'flow-ingredient-bar flow-ingredient-chip, flow-ingredient-bar flow-image-ingredient-chip, flow-ingredient-bar button.chip-container',

  // CDK overlays & menus
  CDK_OVERLAY_CONTAINER: '.cdk-overlay-container',
  CDK_OVERLAY_PANE: '.cdk-overlay-pane',
  CDK_OVERLAY_BACKDROP: '.cdk-overlay-backdrop',
  MAT_MENU_PANEL: '.mat-mdc-menu-panel',
  FILTER_PANEL: '.filter-panel',

  // Generation progress & output tiles
  PENDING_TILE: 'flow-pending-tile',
  GRID_TILE: 'flow-grid-tile-container, .tile-row, [data-tile-id]',
  GENERATED_MEDIA: 'img[src*="media.getMediaUrlRedirect"], video[src*="media.getMediaUrlRedirect"], img[src*="/asb/"], video[src*="/asb/"]'
});

export const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
export const ASB_TOKEN_REGEX = /\/asb\/([A-Za-z0-9_-]+)/;
export const PROJECT_ID_REGEX = /\/project\/([^/?#]+)/i;

export function extractMediaId(value = '') {
  const match = String(value || '').match(UUID_REGEX);
  return match ? match[0].toLowerCase() : '';
}

export function extractAsbToken(value = '') {
  const match = String(value || '').match(ASB_TOKEN_REGEX);
  return match ? match[1] : '';
}

export function extractProjectIdFromUrl(url = '') {
  const match = String(url || '').match(PROJECT_ID_REGEX);
  return match ? match[1].toLowerCase() : 'default';
}
