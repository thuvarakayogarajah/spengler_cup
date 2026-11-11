import { useState } from "react";

// Collectible HC Davos cards from the Figma design (images in public/images/cards/hcd).
// Display only: every card is shown, nothing is read from or saved to the server yet.
const CARDS = [
  { id: "calle-andersson", name: "Calle Andersson" },
  { id: "yannick-frehner", name: "Yannick Frehner" },
  { id: "davyd-barandun", name: "Davyd Barandun" },
  { id: "brendan-lemieux", name: "Brendan Lemieux" },
  { id: "chris-egli", name: "Chris Egli" },
  { id: "simon-ryfors", name: "Simon Ryfors" },
  { id: "enzo-corvi", name: "Enzo Corvi" },
  { id: "adam-tambellini", name: "Adam Tambellini" },
  { id: "filip-zadina", name: "Filip Zadina" },
  { id: "enzo-guebey", name: "Enzo Guebey" },
] as const;

export default function CollectedCards() {
  const [selected, setSelected] = useState<string | null>(null);
  return <section className="collected-cards" aria-labelledby="collected-cards-title">
    <div className="collected-cards-head">
      <h2 id="collected-cards-title" className="display">Collected cards</h2>
      <span>HC Davos · {CARDS.length} cards</span>
    </div>
    <ul className="collected-cards-grid">
      {CARDS.map((card) => {
        const isSelected = selected === card.id;
        return <li key={card.id}>
          <button
            type="button"
            className="collected-card"
            data-selected={isSelected || undefined}
            aria-pressed={isSelected}
            aria-label={`${card.name}, HC Davos card`}
            onClick={() => setSelected((current) => current === card.id ? null : card.id)}
          >
            <img src={`/images/cards/hcd/${card.id}.png`} alt="" width="1064" height="1478" loading="lazy" decoding="async" draggable={false} />
          </button>
        </li>;
      })}
    </ul>
  </section>;
}
