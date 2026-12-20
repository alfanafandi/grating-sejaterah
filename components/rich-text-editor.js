"use client";

import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  RemoveFormatting,
  Underline,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const emptyMarks = {
  bold: false,
  italic: false,
  underline: false,
  ul: false,
  ol: false,
  block: "p",
};

export function RichTextEditor({ name, initialValue = "", labelId }) {
  const editorRef = useRef(null);
  const [value, setValue] = useState(initialValue);
  const [marks, setMarks] = useState(emptyMarks);

  const syncValue = useCallback(() => {
    if (!editorRef.current) return;
    setValue(editorRef.current.innerHTML);
  }, []);

  const refreshMarks = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;
    if (!editor.contains(selection.anchorNode)) return;

    const rawBlock = String(document.queryCommandValue("formatBlock") || "p")
      .replace(/[<>]/g, "")
      .toLowerCase();

    setMarks({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      ul: document.queryCommandState("insertUnorderedList"),
      ol: document.queryCommandState("insertOrderedList"),
      block: rawBlock === "h2" || rawBlock === "h3" ? rawBlock : "p",
    });
  }, []);

  useEffect(() => {
    if (!editorRef.current) return;
    if (editorRef.current.innerHTML !== initialValue) {
      editorRef.current.innerHTML = initialValue;
      setValue(initialValue);
    }
  }, [initialValue]);

  useEffect(() => {
    document.addEventListener("selectionchange", refreshMarks);
    return () => document.removeEventListener("selectionchange", refreshMarks);
  }, [refreshMarks]);

  const runCommand = (command, commandValue = null) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand("defaultParagraphSeparator", false, "p");
    document.execCommand(command, false, commandValue);
    syncValue();
    refreshMarks();
  };

  const ToolbarButton = ({ active = false, title, onClick, children }) => (
    <button
      type="button"
      className={active ? "rte-btn active" : "rte-btn"}
      aria-pressed={active}
      title={title}
      aria-label={title}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );

  return (
    <div className="rte-shell">
      <div className="rte-toolbar" role="toolbar" aria-label="Format teks">
        <div className="rte-group">
          <ToolbarButton active={marks.block === "p"} title="Paragraf" onClick={() => runCommand("formatBlock", "<p>")}>
            <Pilcrow size={16} />
          </ToolbarButton>
          <ToolbarButton active={marks.block === "h2"} title="Judul Bagian (Heading 2)" onClick={() => runCommand("formatBlock", "<h2>")}>
            <Heading2 size={16} />
          </ToolbarButton>
          <ToolbarButton active={marks.block === "h3"} title="Subjudul (Heading 3)" onClick={() => runCommand("formatBlock", "<h3>")}>
            <Heading3 size={16} />
          </ToolbarButton>
        </div>

        <div className="rte-group">
          <ToolbarButton active={marks.bold} title="Tebal (Bold)" onClick={() => runCommand("bold")}>
            <Bold size={16} />
          </ToolbarButton>
          <ToolbarButton active={marks.italic} title="Miring (Italic)" onClick={() => runCommand("italic")}>
            <Italic size={16} />
          </ToolbarButton>
          <ToolbarButton active={marks.underline} title="Garis bawah (Underline)" onClick={() => runCommand("underline")}>
            <Underline size={16} />
          </ToolbarButton>
        </div>

        <div className="rte-group">
          <ToolbarButton active={marks.ul} title="Daftar poin (Bullet list)" onClick={() => runCommand("insertUnorderedList")}>
            <List size={16} />
          </ToolbarButton>
          <ToolbarButton active={marks.ol} title="Daftar bernomor (Numbered list)" onClick={() => runCommand("insertOrderedList")}>
            <ListOrdered size={16} />
          </ToolbarButton>
        </div>

        <div className="rte-group">
          <ToolbarButton title="Urungkan (Undo)" onClick={() => runCommand("undo")}>
            <Undo2 size={16} />
          </ToolbarButton>
          <ToolbarButton title="Ulangi (Redo)" onClick={() => runCommand("redo")}>
            <Redo2 size={16} />
          </ToolbarButton>
          <ToolbarButton title="Hapus format" onClick={() => runCommand("removeFormat")}>
            <RemoveFormatting size={16} />
          </ToolbarButton>
        </div>
      </div>

      <div
        ref={editorRef}
        className="rte-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-labelledby={labelId}
        data-placeholder="Tulis naskah Tentang Kami di sini…"
        onInput={() => {
          syncValue();
          refreshMarks();
        }}
        onBlur={syncValue}
        onKeyUp={refreshMarks}
        onMouseUp={refreshMarks}
      />

      <input type="hidden" name={name} value={value} />
    </div>
  );
}
