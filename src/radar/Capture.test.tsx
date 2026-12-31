import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubViewport } from "../shell/testViewport";
import { RadarPage } from "./RadarPage";
import {
  jsonResponse,
  manualItem,
  manualSource,
  radarArticle,
  radarItem,
  radarPage,
  radarSource,
  stubCore,
} from "./testData";
import { renderWithClient } from "./testRender";

const NOW = new Date(2026, 11, 22, 10, 0);
const URL_TO_CAPTURE = "https://www.example.com/p/abc123";
const CAPTURED = manualItem({ note: "Hook idea." });
// An item the first page of "Todos" has, and one it does not.
const LOADED = radarArticle();
const NOT_LOADED = radarItem({
  id: "0a1b2c3d4e5f60718293a4b5c6d7e8f9",
  title: "An older example video",
  url: "https://www.example.com/watch?v=older",
});

const VIEWPORTS = [
  { name: "desktop 1440", width: 1440, container: "dialog" },
  { name: "tablet 768", width: 768, container: "dialog" },
  { name: "mobile 390", width: 390, container: "sheet" },
] as const;

interface Viewport {
  width: number;
}

const scrollIntoView = vi.fn<Element["scrollIntoView"]>();

function setUp(handlers: Parameters<typeof stubCore>[0], viewport: Viewport = { width: 1440 }) {
  const resize = stubViewport(viewport);
  const core = stubCore({
    items: (params) =>
      radarPage([radarItem(), LOADED], null, params.get("state") === "unreviewed" ? 138 : 242),
    sources: () => [manualSource(), radarSource()],
    ...handlers,
  });
  renderWithClient(<RadarPage clock={() => NOW} />);
  return { core, resize };
}

// The requests of one kind that the page made.
function requests(core: ReturnType<typeof stubCore>, method: string, path: RegExp) {
  return core.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? "GET") === method && path.test(new URL(url, "http://x").pathname),
  );
}
const posts = (core: ReturnType<typeof stubCore>) =>
  requests(core, "POST", /^\/api\/radar\/items$/);
const itemGets = (core: ReturnType<typeof stubCore>) =>
  requests(core, "GET", /^\/api\/radar\/items\/[^/]+$/);
const listGets = (core: ReturnType<typeof stubCore>) =>
  requests(core, "GET", /^\/api\/radar\/items$/);

const opener = () => screen.getByRole("button", { name: "Capturar link" });
const dialog = () => screen.getByRole("dialog", { name: "Capturar link" });
const inDialog = () => within(dialog());

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("tab", { name: "Nuevos · 138" });
  await user.click(opener());
  return inDialog();
}

async function pickPlatform(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(inDialog().getByRole("button", { name: "Plataforma" }));
  await user.click(screen.getByRole("option", { name }));
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  { url = URL_TO_CAPTURE, platform = "Instagram", note = "" } = {},
) {
  const form = inDialog();
  await user.type(form.getByLabelText("URL del contenido"), url);
  await pickPlatform(user, platform);
  if (note !== "") {
    await user.type(form.getByLabelText("Nota (opcional)"), note);
  }
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(inDialog().getByRole("button", { name: /^(Capturar link|Reintentar)$/ }));

const rows = () => screen.getAllByRole("article");

// The row under the tag "Ya estaba en tu radar": the tag is above the row, in the same list item
// and outside the row itself, 8 px apart.
function rowOfTag(tag: HTMLElement): HTMLElement {
  const item = tag.closest("li");
  const row = item === null ? null : within(item).getByRole("article");
  if (item === null || row === null) {
    throw new Error("The tag is not in a list item");
  }
  expect(row).not.toContainElement(tag);
  expect(item).toHaveClass("flex-col", "gap-2");
  expect(item.firstElementChild).toBe(tag);
  expect(item.children[1]).toBe(row);
  return row;
}

describe("the manual capture of a link", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      writable: true,
      value: scrollIntoView,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    scrollIntoView.mockClear();
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  });

  describe.each(VIEWPORTS)("at $name", ({ width, container }) => {
    const viewport = { width };
    const edge = (name: string) => dialog().querySelector(`[data-part="${name}"]`);

    describe("opening the form (AC1, AC4b)", () => {
      it("opens from the button of the glass bar with the URL, the platform and the note", async () => {
        setUp({}, viewport);
        const user = userEvent.setup();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        const form = await openForm(user);

        expect(dialog()).toHaveAttribute("aria-modal", "true");
        expect(form.getByText("CAPTURA MANUAL")).toBeInTheDocument();
        expect(form.getByRole("heading", { name: "Capturar link" })).toBeInTheDocument();
        const url = form.getByLabelText("URL del contenido");
        expect(url).toHaveAttribute("placeholder", "https://…");
        expect(url).toHaveValue("");
        expect(
          form.getByText("Pega un link https de Instagram, TikTok, LinkedIn, X o Creative Center"),
        ).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveTextContent(
          "Elige una plataforma",
        );
        expect(form.getByText("Obligatoria")).toBeInTheDocument();
        const note = form.getByLabelText("Nota (opcional)");
        expect(note).toHaveAttribute("placeholder", "Por qué te interesa este link");
        expect(form.getByText("Hasta 2000 caracteres")).toBeInTheDocument();
        expect(form.getByText("0 / 2000")).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Capturar link" })).toBeInTheDocument();
        expect(url).toHaveFocus();
      });

      it(`is ${container === "dialog" ? "a 440 px dialog over a scrim of the whole screen" : "a 390 px bottom sheet with a handle and stacked buttons"}`, async () => {
        setUp({}, viewport);
        await openForm(userEvent.setup());

        const scrimElement = dialog().parentElement;
        expect(scrimElement).toHaveClass("fixed", "inset-0", "bg-scrim");
        if (container === "dialog") {
          expect(scrimElement).toHaveClass("items-center");
          expect(dialog()).toHaveClass("w-110", "p-6", "gap-5", "rounded-xl", "bg-surface-glass");
          expect(dialog()).toHaveClass("backdrop-blur-[24px]");
          expect(edge("led")).toHaveClass("h-px", "w-24", "bg-action");
          expect(edge("handle")).toBeNull();
          expect(inDialog().getByLabelText("URL del contenido")).toHaveClass("h-8", "rounded-md");
          expect(edge("divider")).toBeNull();
          expect(inDialog().getByRole("heading", { name: "Capturar link" })).toHaveClass("text-lg");
          const cancel = inDialog().getByRole("button", { name: "Cancelar" });
          expect(cancel).toHaveClass("text-text-muted", "px-3.5", "py-2");
          expect(cancel).not.toHaveClass("border");
          expect(cancel.parentElement).toHaveClass("justify-end", "gap-2");
          expect(inDialog().getByLabelText("Nota (opcional)")).toHaveClass("h-22");
        } else {
          expect(scrimElement).toHaveClass("items-end");
          expect(dialog()).toHaveClass("w-[390px]", "rounded-t-[28px]");
          expect(edge("handle")).toHaveClass("h-1", "w-9");
          expect(edge("led")).toBeNull();
          expect(inDialog().getByLabelText("URL del contenido")).toHaveClass("h-10");
          expect(inDialog().getByLabelText("Nota (opcional)")).toHaveClass("h-24");
          // The primary button is on top of "Cancelar", both across the width.
          const primary = inDialog().getByRole("button", { name: "Capturar link" });
          const cancel = inDialog().getByRole("button", { name: "Cancelar" });
          expect(primary.parentElement).toHaveClass("flex-col-reverse");
          expect(primary).toHaveClass("w-full", "py-[11px]", "px-3.5");
          expect(cancel).toHaveClass("w-full", "py-[11px]", "px-3.5");
          // A divider of 1 px over the footer, and the handle in a row with padding [10,0,4,0].
          expect(edge("divider")).toHaveClass("h-px", "bg-border");
          expect(edge("divider")?.nextElementSibling).toBe(primary.parentElement);
          expect(edge("handle")?.parentElement).toHaveClass("pt-2.5", "pb-1");
          expect(inDialog().getByRole("button", { name: "Cerrar" })).toHaveClass("size-8");
        }
      });

      it("offers the five platforms with their mark, and picks one", async () => {
        setUp({}, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);

        await user.click(form.getByRole("button", { name: "Plataforma" }));

        const listbox = screen.getByRole("listbox", { name: "Plataforma" });
        expect(listbox).toHaveClass("w-full", "mt-1.5", "backdrop-blur-[24px]");
        const options = within(listbox).getAllByRole("option");
        expect(options.map((option) => option.textContent)).toEqual([
          "Instagram",
          "TikTok",
          "LinkedIn",
          "X",
          "Creative Center",
        ]);
        expect(
          options.map((option) =>
            option.querySelector("[data-platform]")?.getAttribute("data-platform"),
          ),
        ).toEqual(["instagram", "tiktok", "linkedin", "x", "creative_center"]);

        await user.click(within(listbox).getByRole("option", { name: "LinkedIn" }));

        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveTextContent("LinkedIn");
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveFocus();
      });

      it("counts the note as it is typed and stops at 2000 characters", async () => {
        setUp({}, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);
        const note = form.getByLabelText("Nota (opcional)");

        await user.type(note, "Hook");
        expect(form.getByText("4 / 2000")).toBeInTheDocument();

        expect(note).toHaveAttribute("maxlength", "2000");
      });

      it("closes with Cancelar, with the close button and with Escape, and the focus goes back to the button", async () => {
        const { core } = setUp({}, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);

        await user.click(form.getByRole("button", { name: "Cancelar" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(opener()).toHaveFocus();

        await user.click(opener());
        await user.click(inDialog().getByRole("button", { name: "Cerrar" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        await user.click(opener());
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(opener()).toHaveFocus();
        expect(posts(core)).toHaveLength(0);
      });

      it("keeps the focus inside while it is open", async () => {
        setUp({}, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);
        const close = form.getByRole("button", { name: "Cerrar" });
        const submitButton = form.getByRole("button", { name: "Capturar link" });

        expect(form.getByLabelText("URL del contenido")).toHaveFocus();
        await user.tab({ shift: true });
        expect(close).toHaveFocus();
        await user.tab({ shift: true });
        expect(submitButton).toHaveFocus();
        await user.tab();
        expect(close).toHaveFocus();
      });

      it("does not close with a click on the scrim: only Escape, Cancelar and the close button do", async () => {
        setUp({}, viewport);
        const user = userEvent.setup();
        await openForm(user);
        const scrimElement = dialog().parentElement;
        expect(scrimElement).not.toBeNull();
        if (scrimElement === null) return;

        await user.click(scrimElement);

        expect(dialog()).toBeInTheDocument();
      });

      it("closes only the menu with Escape when the platform list is open", async () => {
        setUp({}, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);
        await user.click(form.getByRole("button", { name: "Plataforma" }));

        await user.keyboard("{Escape}");

        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
        expect(dialog()).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveFocus();
      });
    });

    describe("validation in the client (AC2)", () => {
      it("shows what is wrong and sends nothing", async () => {
        const { core } = setUp({ capture: () => jsonResponse(CAPTURED, 201) }, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);

        await submit(user);

        expect(form.getByText("La URL debe empezar con https://")).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveAccessibleDescription(
          "Elige una plataforma",
        );
        expect(form.getByLabelText("URL del contenido")).toHaveAttribute("aria-invalid", "true");
        expect(form.getByLabelText("URL del contenido")).toHaveClass("border-danger");
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveAttribute(
          "aria-invalid",
          "true",
        );
        if (container === "dialog") {
          expect(edge("led")).toHaveClass("bg-danger");
        }
        expect(posts(core)).toHaveLength(0);
        expect(dialog()).toBeInTheDocument();
      });

      it.each([
        ["http", "http://www.example.com/p/abc123"],
        ["no scheme", "www.example.com/p/abc123"],
        ["another scheme", "ftp://www.example.com/p/abc123"],
        ["not a URL", "https://"],
      ])("does not take a URL with %s", async (_case, url) => {
        const { core } = setUp({ capture: () => jsonResponse(CAPTURED, 201) }, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);
        await fillForm(user, { url });

        await submit(user);

        expect(form.getByLabelText("URL del contenido")).toHaveAccessibleDescription(
          "La URL debe empezar con https://",
        );
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveAccessibleDescription(
          "Obligatoria",
        );
        expect(posts(core)).toHaveLength(0);
      });

      it("clears the mark of a field as soon as it is edited", async () => {
        setUp({}, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);
        await submit(user);

        await user.type(form.getByLabelText("URL del contenido"), "https://www.example.com");

        expect(form.queryByText("La URL debe empezar con https://")).not.toBeInTheDocument();
        expect(form.getByLabelText("URL del contenido")).toHaveAttribute("aria-invalid", "false");
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveAttribute(
          "aria-invalid",
          "true",
        );
        await pickPlatform(user, "TikTok");
        expect(form.getByRole("button", { name: "Plataforma" })).toHaveAttribute(
          "aria-invalid",
          "false",
        );
        expect(form.getByText("Obligatoria")).toBeInTheDocument();
      });
    });

    describe("a link that is captured (AC4)", () => {
      it("closes the form, says so, and puts the item first in Nuevos with the counts up by one, with no reload", async () => {
        const { core } = setUp({ capture: () => jsonResponse(CAPTURED, 201) }, viewport);
        const user = userEvent.setup();
        await openForm(user);
        await fillForm(user, { note: "Hook idea." });
        const listRequests = listGets(core).length;

        await submit(user);

        await waitFor(() => {
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });
        expect(posts(core)).toHaveLength(1);
        expect(JSON.parse(posts(core)[0]?.[1]?.body as string)).toEqual({
          url: URL_TO_CAPTURE,
          platform: "instagram",
          note: "Hook idea.",
        });
        const toast = screen.getByRole("status", { name: "" });
        expect(toast).toHaveTextContent("Link capturado · aparece en Nuevos");
        expect(within(toast).queryByRole("button", { name: "Deshacer" })).not.toBeInTheDocument();
        const first = rows()[0];
        expect(first).toBeDefined();
        if (first === undefined) return;
        expect(within(first).getByRole("heading", { level: 3 })).toHaveTextContent(URL_TO_CAPTURE);
        expect(within(first).getByRole("heading", { level: 3 })).toHaveClass("font-mono");
        expect(within(first).getByText("Manual")).toBeInTheDocument();
        expect(within(first).getByText("Tu nota: Hook idea.")).toBeInTheDocument();
        expect(within(first).getByRole("img", { name: "Instagram" })).toBeInTheDocument();
        expect(rows()).toHaveLength(3);
        expect(screen.getByRole("tab", { name: "Nuevos · 139" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Todos · 243" })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Ideas · 242" })).toBeInTheDocument();
        expect(
          screen.getByText(
            container === "sheet" ? "RADAR · 139 NUEVOS" : "RADAR DE CONTENIDO · 139 NUEVOS",
          ),
        ).toBeInTheDocument();
        expect(listGets(core)).toHaveLength(listRequests);
      });

      it("sends the URL without the spaces around it and no note when it is empty", async () => {
        const { core } = setUp({ capture: () => jsonResponse(manualItem(), 201) }, viewport);
        const user = userEvent.setup();
        await openForm(user);
        await fillForm(user, { url: `  ${URL_TO_CAPTURE}  `, platform: "X", note: "   " });

        await submit(user);

        await waitFor(() => {
          expect(posts(core)).toHaveLength(1);
        });
        expect(JSON.parse(posts(core)[0]?.[1]?.body as string)).toEqual({
          url: URL_TO_CAPTURE,
          platform: "x",
        });
      });

      it("shows the sending state: fields, Cancelar and the close button disabled, and nothing closes it", async () => {
        let answer: (response: Response) => void = () => undefined;
        setUp(
          {
            capture: () =>
              new Promise<Response>((resolve) => {
                answer = resolve;
              }),
          },
          viewport,
        );
        const user = userEvent.setup();
        const form = await openForm(user);
        await fillForm(user, { note: "Hook idea." });

        await submit(user);

        const sending = await form.findByRole("button", { name: "Capturando…" });
        expect(sending).toBeDisabled();
        expect(form.getByLabelText("URL del contenido")).toBeDisabled();
        expect(form.getByRole("button", { name: "Plataforma" })).toBeDisabled();
        expect(form.getByLabelText("Nota (opcional)")).toBeDisabled();
        expect(form.getByRole("button", { name: "Cancelar" })).toBeDisabled();
        expect(form.getByRole("button", { name: "Cerrar" })).toBeDisabled();
        expect(sending.querySelector("svg")).toHaveClass("animate-spin");
        if (container === "dialog") {
          expect(edge("led")).toHaveClass("bg-action");
        }
        await user.keyboard("{Escape}");
        expect(dialog()).toBeInTheDocument();

        answer(jsonResponse(CAPTURED, 201));
        await waitFor(() => {
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });
      });
    });

    describe("a link that is already in the radar (AC3)", () => {
      const duplicate = (existingId: string) => () =>
        jsonResponse({ error_code: "duplicate", existing_id: existingId }, 409);

      it("says so and offers the item, and does not show the link that was saved", async () => {
        const { core } = setUp({ capture: duplicate(LOADED.id) }, viewport);
        const user = userEvent.setup();
        const form = await openForm(user);
        await fillForm(user);

        await submit(user);

        const notice = await form.findByRole("status");
        expect(notice).toHaveTextContent("Este link ya está en tu radar");
        expect(within(notice).getByRole("button", { name: "Ver elemento" })).toBeInTheDocument();
        expect(notice).not.toHaveTextContent(LOADED.url);
        expect(dialog()).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Capturar link" })).toBeEnabled();
        if (container === "dialog") {
          expect(edge("led")).toHaveClass("bg-signal");
        }
        expect(itemGets(core)).toHaveLength(0);
      });

      it("goes to Todos with every filter and the date off, scrolls to the item and highlights it, when it is loaded", async () => {
        window.history.replaceState(null, "", "/?seccion=ideas&market=mx&fecha=24h&hits_only=true");
        const { core } = setUp({ capture: duplicate(LOADED.id) }, viewport);
        const user = userEvent.setup();
        await screen.findByRole("tab", { name: "Ideas · 242" });
        await user.click(opener());
        await fillForm(user);
        await submit(user);

        await user.click(await inDialog().findByRole("button", { name: "Ver elemento" }));

        await waitFor(() => {
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });
        expect(screen.getByRole("tab", { name: /^Todos/, selected: true })).toBeInTheDocument();
        expect(window.location.search).toBe("?seccion=todos&fecha=todo");
        const highlighted = await screen.findByText("Ya estaba en tu radar");
        expect(highlighted).toHaveClass(
          "bg-ambient-signal",
          "text-signal",
          "h-[22px]",
          "rounded-full",
        );
        expect(highlighted.querySelector("svg")).toHaveClass("lucide-locate-fixed");
        const row = rowOfTag(highlighted);
        expect(row).toHaveClass("border-signal");
        expect(within(row).getByRole("heading", { level: 3 })).toHaveTextContent(
          LOADED.title ?? "",
        );
        await waitFor(() => {
          expect(scrollIntoView).toHaveBeenCalled();
        });
        expect(scrollIntoView.mock.contexts[0]).toBe(row.parentElement);
        expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
        expect(screen.getAllByText("Ya estaba en tu radar")).toHaveLength(1);
        expect(itemGets(core)).toHaveLength(0);
        const lastList = listGets(core).at(-1);
        expect(new URL(lastList?.[0] ?? "", "http://x").searchParams.has("since")).toBe(false);
      });

      it("leaves Nuevos by priority for Todos by recent: the URL does not carry an order Todos does not offer", async () => {
        const { core } = setUp({ capture: duplicate(LOADED.id) }, viewport);
        const user = userEvent.setup();
        await openForm(user);
        await fillForm(user);
        await submit(user);

        await user.click(await inDialog().findByRole("button", { name: "Ver elemento" }));

        await screen.findByText("Ya estaba en tu radar");
        expect(window.location.search).toBe("?seccion=todos&fecha=todo");
        expect(screen.getByRole("button", { name: "Orden Recientes" })).toBeInTheDocument();
        const lastList = listGets(core).at(-1);
        expect(new URL(lastList?.[0] ?? "", "http://x").searchParams.has("sort")).toBe(false);
      });

      it("asks for the item by its id and shows it first, highlighted, when it is not in the page", async () => {
        const { core } = setUp(
          { capture: duplicate(NOT_LOADED.id), item: () => jsonResponse(NOT_LOADED) },
          viewport,
        );
        const user = userEvent.setup();
        await openForm(user);
        await fillForm(user);
        await submit(user);

        await user.click(await inDialog().findByRole("button", { name: "Ver elemento" }));

        const highlighted = await screen.findByText("Ya estaba en tu radar");
        expect(rows()[0]).toBe(rowOfTag(highlighted));
        expect(rows()[0]).toHaveTextContent("An older example video");
        expect(rows()).toHaveLength(3);
        expect(itemGets(core)).toHaveLength(1);
        expect(itemGets(core)[0]?.[0]).toBe(`/api/radar/items/${NOT_LOADED.id}`);
        await waitFor(() => {
          expect(scrollIntoView).toHaveBeenCalled();
        });
        expect(scrollIntoView.mock.contexts[0]).toBe(rows()[0]?.parentElement);
        expect(screen.getByRole("tab", { name: /^Todos/, selected: true })).toBeInTheDocument();
      });

      it("says the item was not found when core answers 404", async () => {
        setUp(
          {
            capture: duplicate(NOT_LOADED.id),
            item: () => jsonResponse({ error_code: "not_found" }, 404),
          },
          viewport,
        );
        const user = userEvent.setup();
        await openForm(user);
        await fillForm(user);
        await submit(user);

        await user.click(await inDialog().findByRole("button", { name: "Ver elemento" }));

        const toast = await screen.findByRole("alert");
        expect(toast).toHaveTextContent("No se encontró el elemento");
        expect(screen.queryByText("Ya estaba en tu radar")).not.toBeInTheDocument();
        expect(rows()).toHaveLength(2);
        expect(screen.getByRole("tab", { name: /^Todos/, selected: true })).toBeInTheDocument();
      });

      it("says the item could not be opened when the request fails otherwise, stays in Todos and highlights nothing", async () => {
        setUp(
          {
            capture: duplicate(NOT_LOADED.id),
            item: () => jsonResponse({ error_code: "internal_error" }, 500),
          },
          viewport,
        );
        const user = userEvent.setup();
        await openForm(user);
        await fillForm(user);
        await submit(user);

        await user.click(await inDialog().findByRole("button", { name: "Ver elemento" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo abrir el elemento.");
        expect(screen.getByRole("tab", { name: /^Todos/, selected: true })).toBeInTheDocument();
        expect(screen.queryByText("Ya estaba en tu radar")).not.toBeInTheDocument();
        expect(rows()).toHaveLength(2);
      });

      it("lets go of the highlight when the filters change", async () => {
        setUp({ capture: duplicate(LOADED.id) }, viewport);
        const user = userEvent.setup();
        await openForm(user);
        await fillForm(user);
        await submit(user);
        await user.click(await inDialog().findByRole("button", { name: "Ver elemento" }));
        await screen.findByText("Ya estaba en tu radar");

        await user.click(screen.getByRole("tab", { name: /^Ideas/ }));

        expect(screen.queryByText("Ya estaba en tu radar")).not.toBeInTheDocument();
      });
    });

    describe("a link that core refuses (AC2, 422)", () => {
      it("shows the notice, keeps the primary button as it was and lets the link be corrected", async () => {
        let attempt = 0;
        const { core } = setUp(
          {
            capture: () => {
              attempt += 1;
              return attempt === 1
                ? jsonResponse({ error_code: "validation_error" }, 422)
                : jsonResponse(CAPTURED, 201);
            },
          },
          viewport,
        );
        const user = userEvent.setup();
        const form = await openForm(user);
        await fillForm(user);

        await submit(user);

        const notice = await form.findByRole("alert");
        expect(notice).toHaveTextContent(
          "El servidor rechazó el link. Revisa la URL y la plataforma.",
        );
        expect(form.getByRole("button", { name: "Capturar link" })).toBeEnabled();
        expect(form.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
        expect(form.getByLabelText("URL del contenido")).toHaveValue(URL_TO_CAPTURE);
        if (container === "dialog") {
          expect(edge("led")).toHaveClass("bg-danger");
        }

        await submit(user);

        await waitFor(() => {
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });
        expect(posts(core)).toHaveLength(2);
      });
    });

    describe("a capture that gets no answer from core (AC5, network error)", () => {
      it("shows the notice and turns the primary button into Reintentar, which sends it again", async () => {
        let attempt = 0;
        const { core } = setUp(
          {
            capture: () => {
              attempt += 1;
              return attempt === 1
                ? Promise.reject(new TypeError("Failed to fetch"))
                : Promise.resolve(jsonResponse(CAPTURED, 201));
            },
          },
          viewport,
        );
        const user = userEvent.setup();
        const form = await openForm(user);
        await fillForm(user);

        await submit(user);

        const notice = await form.findByRole("alert");
        expect(notice).toHaveTextContent(
          "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.",
        );
        const retry = form.getByRole("button", { name: "Reintentar" });
        expect(retry.querySelector("svg")).toHaveClass("lucide-rotate-cw");
        expect(form.queryByRole("button", { name: "Capturar link" })).not.toBeInTheDocument();
        expect(form.getByLabelText("URL del contenido")).toHaveValue(URL_TO_CAPTURE);
        expect(form.getByLabelText("URL del contenido")).toBeEnabled();
        if (container === "dialog") {
          expect(edge("led")).toHaveClass("bg-danger");
        }

        await user.click(retry);

        await waitFor(() => {
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });
        expect(posts(core)).toHaveLength(2);
        expect(screen.getByRole("status", { name: "" })).toHaveTextContent(
          "Link capturado · aparece en Nuevos",
        );
      });

      it.each([
        ["a refused origin (403)", jsonResponse({ error_code: "origin_not_allowed" }, 403)],
        ["a server error (500)", jsonResponse({ error_code: "internal_error" }, 500)],
        [
          "a 409 whose body is not the duplicate one",
          jsonResponse({ error_code: "conflict" }, 409),
        ],
      ])(
        "shows the notice of a refused link, not the network one, when core answers with %s",
        async (_case, answer) => {
          setUp({ capture: () => answer }, viewport);
          const user = userEvent.setup();
          const form = await openForm(user);
          await fillForm(user);

          await submit(user);

          expect(await form.findByRole("alert")).toHaveTextContent(
            "El servidor rechazó el link. Revisa la URL y la plataforma.",
          );
          expect(form.queryByText(/Revisa tu conexión/)).not.toBeInTheDocument();
          expect(form.getByRole("button", { name: "Capturar link" })).toBeEnabled();
          expect(form.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
        },
      );
    });
  });

  describe("the platform with the keyboard", () => {
    it("opens with the arrow keys, moves, and picks with Enter", async () => {
      setUp({});
      const user = userEvent.setup();
      const form = await openForm(user);
      const trigger = form.getByRole("button", { name: "Plataforma" });
      trigger.focus();

      await user.keyboard("{ArrowDown}");
      expect(screen.getByRole("listbox", { name: "Plataforma" })).toHaveFocus();
      await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(trigger).toHaveTextContent("LinkedIn");
      expect(trigger).toHaveFocus();
    });

    it("closes the menu with a click outside, and keeps the platform that was chosen", async () => {
      setUp({});
      const user = userEvent.setup();
      const form = await openForm(user);
      await pickPlatform(user, "TikTok");
      await user.click(form.getByRole("button", { name: "Plataforma" }));

      await user.click(form.getByRole("heading", { name: "Capturar link" }));

      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(form.getByRole("button", { name: "Plataforma" })).toHaveTextContent("TikTok");
    });
  });

  describe("the container follows the width of the screen", () => {
    it("is a sheet from 767 px down: 768 px is the first width of the dialog", async () => {
      setUp({}, { width: 767 });
      await openForm(userEvent.setup());

      expect(dialog().querySelector('[data-part="handle"]')).not.toBeNull();
    });

    it("changes when the screen is resized while the form is open, and keeps what was typed", async () => {
      const { resize } = setUp({}, { width: 1440 });
      const user = userEvent.setup();
      await openForm(user);
      await user.type(inDialog().getByLabelText("URL del contenido"), "https://www.example.com");
      expect(dialog().querySelector('[data-part="handle"]')).toBeNull();

      resize(390);

      await waitFor(() => {
        expect(dialog().querySelector('[data-part="handle"]')).not.toBeNull();
      });
      expect(inDialog().getByLabelText("URL del contenido")).toHaveValue("https://www.example.com");
    });

    it("is a sheet that cannot pass the screen: it scrolls inside and keeps off the safe area", async () => {
      setUp({}, { width: 390 });
      await openForm(userEvent.setup());

      expect(dialog()).toHaveClass("max-h-[calc(100dvh-3rem)]", "pb-[env(safe-area-inset-bottom)]");
      const body = dialog().querySelector('[data-part="body"]');
      expect(body).toHaveClass("overflow-y-auto", "min-h-0");
      expect(body).toContainElement(inDialog().getByRole("button", { name: "Capturar link" }));
      // The handle stays out of the scrolling part.
      expect(body).not.toContainElement(dialog().querySelector('[data-part="handle"]'));
    });

    it("has no height limit as a dialog", async () => {
      setUp({}, { width: 768 });
      await openForm(userEvent.setup());

      expect(dialog()).not.toHaveClass("max-h-[calc(100dvh-3rem)]");
      expect(dialog().querySelector('[data-part="body"]')).toBeNull();
    });

    it("is a dialog when the browser has no matchMedia", async () => {
      stubCore({
        items: () => radarPage([radarItem()], null, 138),
        sources: () => [manualSource(), radarSource()],
      });
      renderWithClient(<RadarPage clock={() => NOW} />);
      const user = userEvent.setup();

      await openForm(user);

      expect(dialog()).toHaveClass("w-110");
    });
  });
});
