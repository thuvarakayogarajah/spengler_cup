/** One footer for the photo-led Quest pages. */
export default function QuestFooter({ note }: { note?: string }) {
  return <footer className="quest-footer"><span>Data Hack Challenge · Match data from the 2025 Spengler Cup Final</span><span className="quest-footer-match">HC Davos vs. U.S. Collegiate Selects</span>{note && <span>{note}</span>}</footer>;
}
