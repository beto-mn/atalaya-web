import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RadarItem } from "../api/radar";
import { RadarPage } from "./RadarPage";
import {
  jsonResponse,
  manualSource,
  radarItem,
  radarPage,
  radarSource,
  stubCore,
} from "./testData";
import { renderWithClient } from "./testRender";

const NOW = new Date(2026, 11, 22, 10, 0);

interface Sent {
  id: string;
  body: { state?: RadarItem["state"]; note?: string | null };
}

// What core answers to a PATCH that it accepts: the item with the changes applied. An empty
// note is erased.
function accepted(item: RadarItem, body: Sent["body"]): Response {
  const note = body.note === undefined ? item.note : body.note === "" ? null : body.note;
  return jsonResponse({ ...item, state: body.state ?? item.state, note });
}

// A page with one item, and a core that accepts or refuses what is sent to it. `sent` lists
// every PATCH in order.
function setUp(item: RadarItem, answer: (attempt: number, sent: Sent) => Response | "accept") {
  const sent: Sent[] = [];
  stubCore({
    items: () => radarPage([item], null, 1),
    sources: () => [manualSource(), radarSource()],
    patch: (id, body) => {
      const request = { id, body: body as Sent["body"] };
      sent.push(request);
      const response = answer(sent.length, request);
      return response === "accept" ? accepted(item, request.body) : response;
    },
  });
  renderWithClient(<RadarPage clock={() => NOW} />);
  return sent;
}

const REFUSED = () => jsonResponse({ error_code: "internal_error" }, 500);
const row = () => screen.getByRole("article");
const state = () => row().getAttribute("data-state");
const button = (name: string) => screen.getByRole("button", { name });

describe("the actions of an item", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("saving as an idea", () => {
    it("opens the editor under the row, with the note optional and empty", async () => {
      setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Guardar como idea"));

      const editor = screen.getByRole("form", { name: "Guardar como idea" });
      expect(editor.previousElementSibling).toBe(row());
      expect(
        within(editor).getByText(/nota opcional, la puedes editar después en Ideas/),
      ).toBeInTheDocument();
      expect(within(editor).getByLabelText("Nota (opcional)")).toHaveValue("");
      expect(within(editor).getByLabelText("Nota (opcional)")).toHaveFocus();
      expect(within(editor).getByText("0 / 2000")).toBeInTheDocument();
      expect(within(editor).getByText("Hasta 2000 caracteres")).toBeInTheDocument();
      expect(within(editor).getByRole("button", { name: "Guardar sin nota" })).toBeInTheDocument();
      expect(within(editor).getByRole("button", { name: "Guardar idea" })).toBeInTheDocument();
    });

    it("saves the state and the note, updates the row at once and says it was saved", async () => {
      let answer: (response: Response) => void = () => undefined;
      const pending = new Promise<Response>((resolve) => {
        answer = resolve;
      });
      const item = radarItem();
      const sent: Sent[] = [];
      stubCore({
        items: () => radarPage([item], null, 1),
        sources: () => [manualSource(), radarSource()],
        patch: (id, body) => {
          sent.push({ id, body: body as Sent["body"] });
          return pending;
        },
      });
      renderWithClient(<RadarPage clock={() => NOW} />);
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Guardar como idea"));
      await user.type(screen.getByLabelText("Nota (opcional)"), "Use it as a hook");
      expect(screen.getByText("16 / 2000")).toBeInTheDocument();
      await user.click(button("Guardar idea"));

      // The row changes before core answers, and the editor is gone.
      await waitFor(() => {
        expect(state()).toBe("idea");
      });
      expect(within(row()).getByText("Tu nota: Use it as a hook")).toBeInTheDocument();
      expect(screen.queryByRole("form")).not.toBeInTheDocument();
      expect(sent).toEqual([{ id: item.id, body: { state: "idea", note: "Use it as a hook" } }]);
      expect(screen.queryByText("Guardado como idea")).not.toBeInTheDocument();

      answer(accepted(item, { state: "idea", note: "Use it as a hook" }));

      const toast = await screen.findByRole("status", { name: "" });
      expect(within(toast).getByText("Guardado como idea")).toBeInTheDocument();
      expect(within(toast).getByRole("button", { name: "Deshacer" })).toBeInTheDocument();
      expect(state()).toBe("idea");
    });

    it('saves only the state with "Guardar sin nota", even if something was typed', async () => {
      const sent = setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Guardar como idea"));
      await user.type(screen.getByLabelText("Nota (opcional)"), "typed and dropped");
      await user.click(button("Guardar sin nota"));

      await waitFor(() => {
        expect(sent).toHaveLength(1);
      });
      expect(sent[0]?.body).toEqual({ state: "idea" });
      expect(await screen.findByText("Guardado como idea")).toBeInTheDocument();
      expect(within(row()).queryByText(/Tu nota/)).not.toBeInTheDocument();
    });

    it("saves only the state when the note is just spaces", async () => {
      const sent = setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Guardar como idea"));
      await user.type(screen.getByLabelText("Nota (opcional)"), "   ");
      await user.click(button("Guardar idea"));

      await waitFor(() => {
        expect(sent).toHaveLength(1);
      });
      expect(sent[0]?.body).toEqual({ state: "idea" });
    });

    it.each([
      [
        "with Cancelar",
        async (user: ReturnType<typeof userEvent.setup>) => {
          await user.click(button("Cancelar"));
        },
      ],
      [
        "with Escape",
        async (user: ReturnType<typeof userEvent.setup>) => {
          await user.keyboard("{Escape}");
        },
      ],
    ])("closes the editor %s and saves nothing", async (_name, close) => {
      const sent = setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Guardar como idea"));
      await user.type(screen.getByLabelText("Nota (opcional)"), "never sent");

      await close(user);

      expect(screen.queryByRole("form")).not.toBeInTheDocument();
      expect(state()).toBe("unreviewed");
      expect(sent).toHaveLength(0);
    });

    it("stops the note at 2000 characters", async () => {
      const sent = setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Guardar como idea"));
      const field = screen.getByLabelText("Nota (opcional)");

      await user.click(field);
      await user.paste("a".repeat(2100));

      expect(screen.getByText("2000 / 2000")).toBeInTheDocument();
      expect(field).toHaveValue("a".repeat(2000));
      await user.click(button("Guardar idea"));
      await waitFor(() => {
        expect(sent).toHaveLength(1);
      });
      expect(sent[0]?.body.note).toHaveLength(2000);
    });
  });

  describe("discarding and undoing", () => {
    it("discards with one click, keeps the item in the list as Descartado and offers to undo", async () => {
      const sent = setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Descartar"));

      expect(
        await screen.findByText("Descartado", { selector: "[role=status] span" }),
      ).toBeInTheDocument();
      expect(sent[0]?.body).toEqual({ state: "discarded" });
      expect(state()).toBe("discarded");
      expect(screen.getAllByRole("article")).toHaveLength(1);
    });

    it("goes back to Nuevo with Deshacer in the toast, and the toast goes away", async () => {
      const sent = setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Descartar"));
      await screen.findByText("Descartado", { selector: "[role=status] span" });

      await user.click(
        within(screen.getByRole("status", { name: "" })).getByRole("button", { name: "Deshacer" }),
      );

      await waitFor(() => {
        expect(state()).toBe("unreviewed");
      });
      expect(sent.map((request) => request.body)).toEqual([
        { state: "discarded" },
        { state: "unreviewed" },
      ]);
      expect(
        screen.queryByText("Descartado", { selector: "[role=status] span" }),
      ).not.toBeInTheDocument();
    });

    it("goes back to Nuevo with Deshacer in the row", async () => {
      const sent = setUp(radarItem({ state: "idea" }), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Deshacer"));

      await waitFor(() => {
        expect(state()).toBe("unreviewed");
      });
      expect(sent[0]?.body).toEqual({ state: "unreviewed" });
    });

    it("closes the toast with its close button", async () => {
      setUp(radarItem(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Descartar"));
      await screen.findByText("Descartado", { selector: "[role=status] span" });

      await user.click(button("Cerrar aviso"));

      expect(
        screen.queryByText("Descartado", { selector: "[role=status] span" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("on an item that is ranked", () => {
    // What Nuevos shows for a judged item: the ring and the priority line are in the row.
    const RANKED = radarItem({
      priority_score: 30.4,
      priority_status: "ok",
      relevance: 0.8,
      pillar: "Recetas rápidas",
      priority_reason: "A dinner recipe that takes ten minutes.",
    });

    it("saves it as an idea with a note and keeps its ring", async () => {
      const sent = setUp(RANKED, () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Guardar como idea"));
      await user.type(screen.getByLabelText("Nota (opcional)"), "Use it as a hook");
      await user.click(button("Guardar idea"));

      await waitFor(() => {
        expect(state()).toBe("idea");
      });
      expect(sent).toEqual([{ id: RANKED.id, body: { state: "idea", note: "Use it as a hook" } }]);
      expect(within(row()).getByRole("img", { name: "Prioridad 30" })).toBeInTheDocument();
    });

    it("discards it, opens the original and undoes with the ring and the help in the row", async () => {
      const sent = setUp(RANKED, () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");
      expect(within(row()).getByRole("link", { name: "Abrir el original" })).toHaveAttribute(
        "href",
        RANKED.url,
      );

      await user.click(button("Descartar"));
      await waitFor(() => {
        expect(state()).toBe("discarded");
      });
      await user.click(within(row()).getByRole("button", { name: "Deshacer" }));

      await waitFor(() => {
        expect(state()).toBe("unreviewed");
      });
      expect(sent.map((request) => request.body)).toEqual([
        { state: "discarded" },
        { state: "unreviewed" },
      ]);
      expect(within(row()).getByRole("img", { name: "Prioridad 30" })).toBeInTheDocument();
      expect(
        within(row()).getByRole("button", { name: "Cómo leer el puntaje" }),
      ).toBeInTheDocument();
    });
  });

  describe("when core refuses", () => {
    it("puts the item back, says so with the states, and Reintentar saves it", async () => {
      const sent = setUp(radarItem(), (attempt) => (attempt === 1 ? REFUSED() : "accept"));
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Guardar como idea"));
      await user.type(screen.getByLabelText("Nota (opcional)"), "Use it as a hook");
      await user.click(button("Guardar idea"));

      const alert = await screen.findByRole("alert");
      expect(
        within(alert).getByText('No se pudo guardar "Idea". El elemento volvió a Nuevo.'),
      ).toBeInTheDocument();
      expect(state()).toBe("unreviewed");
      expect(within(row()).queryByText(/Tu nota/)).not.toBeInTheDocument();

      await user.click(within(alert).getByRole("button", { name: "Reintentar" }));

      expect(await screen.findByText("Guardado como idea")).toBeInTheDocument();
      expect(state()).toBe("idea");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(sent.map((request) => request.body)).toEqual([
        { state: "idea", note: "Use it as a hook" },
        { state: "idea", note: "Use it as a hook" },
      ]);
    });

    it("says the same when a discard fails, and the item goes back to Nuevo", async () => {
      setUp(radarItem(), () => REFUSED());
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Descartar"));

      expect(
        await screen.findByText('No se pudo guardar "Descartado". El elemento volvió a Nuevo.'),
      ).toBeInTheDocument();
      expect(state()).toBe("unreviewed");
    });

    it.each([
      ["Guardar sin nota", "Guardado como idea", "Idea", "idea"],
      ["Descartar", "Descartado", "Descartado", "discarded"],
    ])(
      "names the state that was just saved when the Deshacer of the toast fails after %s",
      async (action, saved, wentBackTo, state) => {
        const sent = setUp(radarItem(), (attempt) => (attempt === 1 ? "accept" : REFUSED()));
        const user = userEvent.setup();
        await screen.findByRole("article");
        if (action === "Descartar") {
          await user.click(button("Descartar"));
        } else {
          await user.click(button("Guardar como idea"));
          await user.click(button(action));
        }
        await screen.findByText(saved, { selector: "[role=status] span" });

        await user.click(
          within(screen.getByRole("status", { name: "" })).getByRole("button", {
            name: "Deshacer",
          }),
        );

        expect(
          await screen.findByText(
            `No se pudo guardar "Nuevo". El elemento volvió a ${wentBackTo}.`,
          ),
        ).toBeInTheDocument();
        expect(sent.map((request) => request.body.state)).toEqual([state, "unreviewed"]);
        expect(state === "idea" ? "idea" : "discarded").toBe(row().getAttribute("data-state"));
      },
    );

    it("names the state it went back to when an undo fails", async () => {
      setUp(radarItem({ state: "idea" }), () => REFUSED());
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Deshacer"));

      expect(
        await screen.findByText('No se pudo guardar "Nuevo". El elemento volvió a Idea.'),
      ).toBeInTheDocument();
      expect(state()).toBe("idea");
    });

    it("treats a refusal for the origin like any other error and shows the item as it was", async () => {
      setUp(radarItem(), () => jsonResponse({ error_code: "origin_not_allowed" }, 403));
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Descartar"));

      expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
      expect(state()).toBe("unreviewed");
    });
  });

  describe("the note of an item that has a decision", () => {
    const withNote = () => radarItem({ state: "idea", note: "Old note" });

    beforeEach(() => {
      window.history.replaceState(null, "", "/?seccion=ideas");
    });

    it("opens the same editor with the note, and saves the new one", async () => {
      const sent = setUp(withNote(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Editar nota"));
      const editor = screen.getByRole("form", { name: "Editar nota" });
      const field = within(editor).getByLabelText("Nota (opcional)");
      expect(field).toHaveValue("Old note");
      expect(
        within(editor).queryByRole("button", { name: "Guardar sin nota" }),
      ).not.toBeInTheDocument();
      await user.clear(field);
      await user.type(field, "New note");
      await user.click(within(editor).getByRole("button", { name: "Guardar nota" }));

      expect(await screen.findByText("Nota guardada")).toBeInTheDocument();
      expect(sent[0]?.body).toEqual({ note: "New note" });
      expect(within(row()).getByText("Tu nota: New note")).toBeInTheDocument();
      expect(state()).toBe("idea");
    });

    it("erases the note when it is saved empty", async () => {
      const sent = setUp(withNote(), () => "accept");
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Editar nota"));
      await user.clear(screen.getByLabelText("Nota (opcional)"));
      await user.click(button("Guardar nota"));

      await waitFor(() => {
        expect(within(row()).queryByText(/Tu nota/)).not.toBeInTheDocument();
      });
      expect(sent[0]?.body).toEqual({ note: "" });
      expect(await screen.findByText("Nota guardada")).toBeInTheDocument();
    });

    it("puts the old note back and says so when core refuses, and Reintentar saves it", async () => {
      const sent = setUp(withNote(), (attempt) => (attempt === 1 ? REFUSED() : "accept"));
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Editar nota"));
      await user.clear(screen.getByLabelText("Nota (opcional)"));
      await user.type(screen.getByLabelText("Nota (opcional)"), "New note");
      await user.click(button("Guardar nota"));

      const alert = await screen.findByRole("alert");
      expect(within(alert).getByText("No se pudo guardar la nota.")).toBeInTheDocument();
      expect(within(row()).getByText("Tu nota: Old note")).toBeInTheDocument();

      await user.click(within(alert).getByRole("button", { name: "Reintentar" }));

      expect(await screen.findByText("Nota guardada")).toBeInTheDocument();
      expect(within(row()).getByText("Tu nota: New note")).toBeInTheDocument();
      expect(sent).toHaveLength(2);
    });
  });
});
