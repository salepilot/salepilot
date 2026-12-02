import type { TranslationKey } from '../../../i18n/types';
import type { StoreAppearanceImage } from '../../appearance.constants';

/** Valor de un ajuste de sección o bloque. Solo datos serializables: nunca HTML, CSS ni código. */
export type SettingValue = string | number | boolean | null | StoreAppearanceImage | readonly string[];
export type SettingRecord = Record<string, SettingValue>;

export interface FieldVisibility {
  /** Campo del que depende la visibilidad. */
  id: string;
  /** Valores del campo que hacen visible este control. */
  values: readonly string[];
}

interface BaseField {
  id: string;
  labelKey: TranslationKey;
  infoKey?: TranslationKey;
  /** Divulgación progresiva: oculta el control cuando otro campo no tiene uno de estos valores. */
  visibleWhen?: FieldVisibility;
}

export interface TextField extends BaseField {
  type: 'text';
  default?: string;
  maxLength?: number;
  placeholderKey?: TranslationKey;
}

export interface TextareaField extends BaseField {
  type: 'textarea';
  default?: string;
  maxLength?: number;
  placeholderKey?: TranslationKey;
}

export interface RichTextField extends BaseField {
  type: 'richtext';
  default?: string;
  maxLength?: number;
}

export interface ImagePickerField extends BaseField {
  type: 'image_picker';
  default?: StoreAppearanceImage | null;
}

export interface ColorField extends BaseField {
  type: 'color';
  default: string;
}

export interface SelectOption {
  value: string;
  labelKey: TranslationKey;
}

export interface SelectField extends BaseField {
  type: 'select';
  options: readonly SelectOption[];
  default: string;
}

export interface RangeField extends BaseField {
  type: 'range';
  min: number;
  max: number;
  step?: number;
  unitKey?: TranslationKey;
  default: number;
}

export interface CheckboxField extends BaseField {
  type: 'checkbox';
  default: boolean;
}

export interface UrlField extends BaseField {
  type: 'url';
  default?: string | null;
}

export interface HeaderField {
  type: 'header';
  labelKey: TranslationKey;
  visibleWhen?: FieldVisibility;
}

export interface ParagraphField {
  type: 'paragraph';
  textKey: TranslationKey;
  visibleWhen?: FieldVisibility;
}

/** Tipo de control que el panel de administración sabe pintar sin conocer la sección concreta. */
export type SettingField =
  | TextField
  | TextareaField
  | RichTextField
  | ImagePickerField
  | ColorField
  | SelectField
  | RangeField
  | CheckboxField
  | UrlField
  | HeaderField
  | ParagraphField;

/** Campos que guardan un valor (los de estructura solo agrupan o explican). */
export type ValueSettingField = Exclude<SettingField, HeaderField | ParagraphField>;

export const isValueField = (field: SettingField): field is ValueSettingField =>
  field.type !== 'header' && field.type !== 'paragraph';
