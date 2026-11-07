/** One footer for the photo-led Quest pages. */
export default function QuestFooter({ note }: { note?: string }) {
  return <footer className="quest-footer"><span>Data Hack Challenge · Demo data</span>{note && <span>{note}</span>}</footer>;
}
