export {
  isValueField,
  type CheckboxField,
  type ColorField,
  type FieldVisibility,
  type HeaderField,
  type ImagePickerField,
  type ParagraphField,
  type RangeField,
  type RichTextField,
  type SelectField,
  type SelectOption,
  type SettingField,
  type SettingRecord,
  type SettingValue,
  type TextareaField,
  type TextField,
  type UrlField,
  type ValueSettingField,
} from './schema/field';
export {
  SECTION_TYPES,
  type BlockDefinition,
  type SectionPreset,
  type SectionSchema,
  type SectionType,
} from './schema/section';
export {
  TEMPLATE_PAGES,
  TEMPLATE_SECTION_LIMIT,
  appearanceDocumentSchema,
  previewAppearanceDocumentSchema,
  resolveAppearanceDocument,
  resolveSectionInstance,
  resolveTemplateDocument,
  type AppearanceDocument,
  type AppearanceTokens,
  type BlockInstance,
  type ResolveDocumentOptions,
  type SectionInstance,
  type TemplateDocument,
  type TemplatePage,
} from './schema/template';
export {
  defaultValueFor,
  resolveBlockSettings,
  resolveSectionBlocks,
  resolveSectionSettings,
  type ResolvedBlock,
} from './schema/defaults';
export {
  hasTemplateErrors,
  validateTemplateDocument,
  type TemplateIssue,
  type TemplateIssueSeverity,
  type ValidateTemplateOptions,
} from './schema/validate';
export {
  validateAppearanceDocumentTemplates,
  type DocumentTemplateIssue,
} from './schema/documentValidate';
export { SECTION_REGISTRY, SECTION_SCHEMAS, sectionSchemaFor } from './registry/sections';
export { TemplateRenderer } from './renderer/TemplateRenderer';
export { SectionBoundary } from './renderer/SectionBoundary';
export { STORE_CONTACT_ANCHOR } from './renderer/anchors';
export {
  readBannerTarget,
  readBoolean,
  readHeroVariant,
  readImage,
  readNumber,
  readText,
  readTextList,
} from './renderer/settings';
export type {
  CategoryVariant,
  HeroVariant,
  SectionComponentProps,
  SectionEntry,
  StorefrontCategory,
  StorefrontContact,
  StorefrontPageData,
  StorefrontSystemContent,
  StorefrontProductPage,
  StorefrontRenderContext,
} from './renderer/types';
export {
  fromLegacyAppearance,
  type LegacyAppearanceOptions,
  type SocialLinkInput,
} from './migration/fromLegacyAppearance';
export * from './editor';
