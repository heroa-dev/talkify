"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import type { EditorView } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import type { ReactNode } from "react";
import { FaBold, FaFillDrip, FaHighlighter, FaItalic, FaLink, FaUnderline } from "react-icons/fa6";

export default function RichTextEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Link.configure({
        autolink: true,
        openOnClick: false,
        protocols: ["http", "https", "mailto"],
        HTMLAttributes: {
          rel: "noopener noreferrer",
          target: "_blank",
        },
      }),
      Image.configure({
        allowBase64: true,
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({
        placeholder: "Write your post...",
      }),
    ],
    content: value || "",
    autofocus: "end",
    editorProps: {
      attributes: {
        class:
          "min-h-[420px] px-0 py-3 text-[15px] leading-7 text-zinc-900 outline-none",
      },
      handlePaste(view, event) {
        const files = [...(event.clipboardData?.files || [])].filter((file) => file.type.startsWith("image/"));
        if (files.length === 0) return false;

        for (const file of files) insertImageFile(file, (src) => insertImageIntoView(view, src));
        return true;
      },
      handleDrop(view, event) {
        const files = [...(event.dataTransfer?.files || [])].filter((file) => file.type.startsWith("image/"));
        if (files.length === 0) return false;

        for (const file of files) insertImageFile(file, (src) => insertImageIntoView(view, src));
        return true;
      },
    },
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  if (!editor) {
    return <div className="mt-1 h-[420px]" />;
  }

  return (
    <div className="rich-editor prose prose-zinc mt-1 max-w-none">
      <BubbleMenu
        editor={editor}
        options={{ placement: "top", offset: 8 }}
        className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-white p-1 shadow-xl"
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => event.stopPropagation()}
      >
        <BubbleButton active={editor.isActive("bold")} icon={<FaBold />} label="Bold" onClick={() => editor.chain().focus().toggleBold().run()} />
        <BubbleButton active={editor.isActive("italic")} icon={<FaItalic />} label="Italic" onClick={() => editor.chain().focus().toggleItalic().run()} />
        <BubbleButton active={editor.isActive("underline")} icon={<FaUnderline />} label="Underline" onClick={() => editor.chain().focus().toggleUnderline().run()} />
        <BubbleButton
          active={editor.isActive("highlight")}
          icon={<FaHighlighter />}
          label="Highlight"
          onClick={() => editor.chain().focus().toggleHighlight({ color: "#fef3c7" }).run()}
        />
        <BubbleButton active={editor.isActive("link")} icon={<FaLink />} label="Link" onClick={() => setLink(editor)} />
        <label className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-xs font-semibold text-zinc-600 hover:bg-zinc-100" title="Text color">
          <FaFillDrip aria-hidden="true" />
          <input
            type="color"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            defaultValue="#111827"
            onInput={(event) => editor.chain().focus().setColor(event.currentTarget.value).run()}
            onChange={(event) => editor.chain().focus().setColor(event.currentTarget.value).run()}
          />
        </label>
        <label className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-xs font-semibold text-zinc-600 hover:bg-zinc-100" title="Highlight color">
          <FaHighlighter aria-hidden="true" />
          <input
            type="color"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            defaultValue="#fef3c7"
            onInput={(event) => editor.chain().focus().toggleHighlight({ color: event.currentTarget.value }).run()}
            onChange={(event) => editor.chain().focus().toggleHighlight({ color: event.currentTarget.value }).run()}
          />
        </label>
      </BubbleMenu>
      <EditorContent editor={editor} />
    </div>
  );
}

function BubbleButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={[
        "inline-flex h-8 w-8 items-center justify-center rounded-md text-xs font-semibold hover:bg-zinc-100",
        active ? "bg-zinc-100 text-zinc-900" : "text-zinc-600 hover:text-zinc-900",
      ].join(" ")}
      onMouseDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onClick();
      }}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {icon}
    </button>
  );
}

function setLink(editor: NonNullable<ReturnType<typeof useEditor>>) {
  const previousUrl = editor.getAttributes("link").href as string | undefined;
  const url = window.prompt("Paste link URL", previousUrl || "");
  if (url === null) return;
  if (!url) {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    return;
  }
  editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
}

function insertImageFile(file: File, insert: (src: string) => void) {
  if (!file.type.startsWith("image/")) return;
  if (file.size > 1_000_000) {
    window.alert("Image must be under 1 MB.");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => insert(String(reader.result));
  reader.readAsDataURL(file);
}

function insertImageIntoView(view: EditorView, src: string) {
  const image = view.state.schema.nodes.image;
  if (!image) return;
  const node = image.create({ src });
  const transaction = view.state.tr.replaceSelectionWith(node);
  view.dispatch(transaction);
}
