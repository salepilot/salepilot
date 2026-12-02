import React, { useId, useState } from 'react';
import { useTranslation } from '../../../i18n/index';
import { Button } from '../../../atoms/Button';
import { FormField } from '../../../molecules/FormField';
import { Icon } from '../../../atoms/Icon';
import { Textarea } from '../../../atoms/Textarea';
import { resolveSectionInstance, type SectionInstance } from '../schema/template';

interface SectionJsonEditorProps {
  instance: SectionInstance;
  sectionName: string;
  disabled: boolean;
  onApply: (instance: SectionInstance) => void;
}

/**
 * Lectura y escritura del JSON de una instancia. Solo datos serializables: no es un editor de HTML, CSS ni
 * código, y cualquier forma inválida se rechaza antes de tocar el documento.
 */
export const SectionJsonEditor: React.FC<SectionJsonEditorProps> = ({ instance, sectionName, disabled, onApply }) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const regionId = useId();

  const open = () => {
    setText(JSON.stringify(instance, null, 2));
    setError('');
    setExpanded(true);
  };

  const apply = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setError(t('storeSettings.os2.jsonInvalid'));
      return;
    }
    const next = resolveSectionInstance(parsed);
    if (!next) {
      setError(t('storeSettings.os2.jsonInvalid'));
      return;
    }
    onApply(next);
    setError('');
    setExpanded(false);
  };

  return (
    <div className="space-y-2 pt-3">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={disabled}
        aria-expanded={expanded}
        aria-controls={regionId}
        onClick={() => (expanded ? setExpanded(false) : open())}
      >
        <Icon name="Code" size={14} />
        <span>{t(expanded ? 'storeSettings.os2.jsonHide' : 'storeSettings.os2.jsonShow')}</span>
      </Button>

      {expanded && (
        <div id={regionId} className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
          <FormField label={t('storeSettings.os2.jsonLabel', { name: sectionName })} hint={t('storeSettings.os2.jsonHint')} error={error}>
            <Textarea
              rows={12}
              value={text}
              spellCheck={false}
              disabled={disabled}
              className="font-mono text-xs"
              onChange={(event) => {
                setText(event.target.value);
                if (error !== '') setError('');
              }}
            />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="primary" disabled={disabled} onClick={apply}>
              <Icon name="Check" size={14} />
              <span>{t('storeSettings.os2.jsonApply')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={disabled}
              onClick={() => {
                setText(JSON.stringify(instance, null, 2));
                setError('');
              }}
            >
              <Icon name="RotateCcw" size={14} />
              <span>{t('storeSettings.os2.jsonDiscard')}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
