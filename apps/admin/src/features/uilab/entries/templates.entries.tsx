import { useEffect, useRef, useState } from "react";
import { Icon } from "@salepilot/ui";
import { Button } from "@salepilot/ui/atoms/Button";
import {
  EditorLoadError,
  EditorShell,
  EditorSkeleton,
  EditorWorkspace,
} from "@salepilot/ui/templates/EditorShell";
import { EditorTaskPanel } from "@salepilot/ui/templates/EditorTaskPanel";
import { PageShell } from "@salepilot/ui/templates/PageShell";
import { CP_PATHS } from "@/app/router/routes.constants";
import { t } from "@/shared/i18n";
import { LabBlock } from "../components/LabBlock";
import type { LabEntryDef } from "../lib/labEntry";
import { LAB_SERVER_ERROR } from "../uilab.constants";
import { SAMPLE_TEXT } from "../uilab.samples.constants";
import { SAMPLE_EDITOR_TASK_ID } from "../uilab.samples.organisms.constants";

const NOOP = () => undefined;
const FRAME =
  "h-[28rem] overflow-hidden rounded-xl border border-[var(--color-border)]";

const EditorShellSample = () => {
  const [preview, setPreview] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock
        id="templates-editor-workspace"
        title={t("uiLab.blocks.composition")}
      >
        <div className={FRAME}>
          <EditorShell
            contained
            title={SAMPLE_TEXT.title}
            backFallback={CP_PATHS.uiLab}
            backLabel={t("common.back")}
            status={
              <span className="text-xs text-[var(--color-text-muted)]">
                {SAMPLE_TEXT.label}
              </span>
            }
            actions={
              <Button size="sm" onClick={() => setPreview(true)}>
                <Icon name="Eye" size="sm" />
                {SAMPLE_TEXT.open}
              </Button>
            }
          >
            <EditorWorkspace
              panel={() => (
                <div className="p-4 text-sm">{SAMPLE_TEXT.body}</div>
              )}
              canvas={() => (
                <div className="p-4 text-sm">{SAMPLE_TEXT.subtitle}</div>
              )}
              canvasLabel={SAMPLE_TEXT.label}
              canvasHint={SAMPLE_TEXT.hint}
              isPreviewOpen={preview}
              onPreviewClose={() => setPreview(false)}
              previewSheetTitle={SAMPLE_TEXT.title}
            />
          </EditorShell>
        </div>
      </LabBlock>
      <LabBlock id="templates-editor-loading" title={t("uiLab.blocks.loading")}>
        <div className={FRAME}>
          <EditorShell
            contained
            title={SAMPLE_TEXT.title}
            backFallback={CP_PATHS.uiLab}
            backLabel={t("common.back")}
          >
            <EditorSkeleton />
          </EditorShell>
        </div>
      </LabBlock>
      <LabBlock id="templates-editor-error" title={t("uiLab.blocks.error")}>
        <EditorLoadError
          title={SAMPLE_TEXT.title}
          message={SAMPLE_TEXT.error}
          error={LAB_SERVER_ERROR}
          onRetry={NOOP}
        />
      </LabBlock>
    </div>
  );
};

const EditorTaskPanelSample = () => (
  <LabBlock id="templates-task" title={t("uiLab.blocks.composition")}>
    <EditorTaskPanel
      taskId={SAMPLE_EDITOR_TASK_ID}
      title={SAMPLE_TEXT.title}
      hint={SAMPLE_TEXT.hint}
      backLabel={t("common.back")}
      doneLabel={SAMPLE_TEXT.save}
      previewLabel={SAMPLE_TEXT.open}
      headingLevel="h3"
      onClose={NOOP}
      onPreview={NOOP}
    >
      <p className="text-sm">{SAMPLE_TEXT.body}</p>
    </EditorTaskPanel>
  </LabBlock>
);

/** PageShell fija el título de la pestaña (es su función): al salir de la muestra se devuelve el de la ruta del Laboratorio. */
const useRestoreDocumentTitle = () => {
  // Se lee en el render: los efectos de los hijos (PageShell) corren antes y ya habrían cambiado el título.
  const previous = useRef<string | null>(null);
  if (previous.current === null) previous.current = document.title;
  useEffect(
    () => () => {
      document.title = previous.current ?? document.title;
    },
    [],
  );
};

const PageShellSample = () => {
  useRestoreDocumentTitle();
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="templates-page-ready" title={t("uiLab.blocks.composition")}>
        <PageShell
          title={SAMPLE_TEXT.title}
          description={SAMPLE_TEXT.subtitle}
          actions={
            <Button size="sm">
              <Icon name="Plus" size="sm" />
              {SAMPLE_TEXT.action}
            </Button>
          }
        >
          <p className="text-sm">{SAMPLE_TEXT.body}</p>
        </PageShell>
      </LabBlock>
      <LabBlock id="templates-page-loading" title={t("uiLab.blocks.loading")}>
        <PageShell title={SAMPLE_TEXT.title} isLoading>
          <p className="text-sm">{SAMPLE_TEXT.body}</p>
        </PageShell>
      </LabBlock>
      <LabBlock id="templates-page-error" title={t("uiLab.blocks.error")}>
        <PageShell
          title={SAMPLE_TEXT.title}
          error={LAB_SERVER_ERROR}
          onRetry={NOOP}
        >
          <p className="text-sm">{SAMPLE_TEXT.body}</p>
        </PageShell>
      </LabBlock>
    </div>
  );
};

export const TEMPLATE_ENTRIES: readonly LabEntryDef[] = [
  {
    id: "templates-editorShell",
    name: "EditorShell",
    layer: "templates",
    icon: "LayoutDashboard",
    Sample: EditorShellSample,
    also: "EditorWorkspace EditorSkeleton EditorLoadError",
  },
  {
    id: "templates-editorTaskPanel",
    name: "EditorTaskPanel",
    layer: "templates",
    icon: "Pencil",
    Sample: EditorTaskPanelSample,
  },
  {
    id: "templates-pageShell",
    name: "PageShell",
    layer: "templates",
    icon: "Table2",
    Sample: PageShellSample,
  },
];
