import FanQuestHeader from "../../components/FanQuestHeader";
import { useState } from "react";
import { Link } from "react-router";
import { fanThemeStyle, getFanTheme, isTeamId, TEAM_THEMES, readFanProfile } from "../../lib/fanProfile";

type TeamKey =
  | "hcd"
  | "scl"
  | "man"
  | "usc"
  | "fhc"
  | "ilv"
  | "loser"
  | "winner"
  | "final"
  | "torriani"
  | "cattini";

type TeamToken = {
  key: TeamKey;
  label: string;
};

type Match = {
  dateLabel: string;
  date: string;
  time: string;
  gameNumber: string;
  left: TeamToken;
  right: TeamToken;
};

const TEAM_STYLES: Record<
  TeamKey,
  {
    bg: string;
    text: string;
    border: string;
  }
> = {
  hcd: {
    bg: "#69C9DA",
    text: "#FFFFFF",
    border: "#56B8CA",
  },
  scl: {
    bg: "#0A2E63",
    text: "#FFFFFF",
    border: "#08244E",
  },
  man: {
    bg: "#114B93",
    text: "#FFFFFF",
    border: "#0C3C74",
  },
  usc: {
    bg: "#8ED5E8",
    text: "#FFFFFF",
    border: "#75C5DC",
  },
  fhc: {
    bg: "#7BD4E3",
    text: "#FFFFFF",
    border: "#63C4D6",
  },
  ilv: {
    bg: "#0B2F67",
    text: "#FFFFFF",
    border: "#08244E",
  },
  loser: {
    bg: "#C7CDD3",
    text: "#FFFFFF",
    border: "#B6BEC6",
  },
  winner: {
    bg: "#92A0AE",
    text: "#FFFFFF",
    border: "#7E8B98",
  },
  final: {
    bg: "#B88C26",
    text: "#FFFFFF",
    border: "#A07A22",
  },
  torriani: {
    bg: "#0A2E63",
    text: "#FFFFFF",
    border: "#08244E",
  },
  cattini: {
    bg: "#7BD4E3",
    text: "#FFFFFF",
    border: "#63C4D6",
  },
};

const preliminaryMatches: Match[] = [
  {
    dateLabel: "Saturday",
    date: "26.12.2026",
    time: "15:10",
    gameNumber: "01",
    left: { key: "scl", label: "SCL Tigers" },
    right: { key: "man", label: "Adler Mannheim" },
  },
  {
    dateLabel: "Saturday",
    date: "26.12.2026",
    time: "20:15",
    gameNumber: "02",
    left: { key: "fhc", label: "Frölunda HC" },
    right: { key: "usc", label: "U.S. Collegiate Selects" },
  },
  {
    dateLabel: "Sunday",
    date: "27.12.2026",
    time: "15:10",
    gameNumber: "03",
    left: { key: "ilv", label: "Ilves Tampere" },
    right: { key: "loser", label: "Loser Game 1" },
  },
  {
    dateLabel: "Sunday",
    date: "27.12.2026",
    time: "20:15",
    gameNumber: "04",
    left: { key: "hcd", label: "HC Davos" },
    right: { key: "loser", label: "Loser Game 2" },
  },
  {
    dateLabel: "Monday",
    date: "28.12.2026",
    time: "15:10",
    gameNumber: "05",
    left: { key: "winner", label: "Winner Game 1" },
    right: { key: "ilv", label: "Ilves Tampere" },
  },
  {
    dateLabel: "Monday",
    date: "28.12.2026",
    time: "20:15",
    gameNumber: "06",
    left: { key: "winner", label: "Winner Game 2" },
    right: { key: "hcd", label: "HC Davos" },
  },
];

const preSemiMatches: Match[] = [
  {
    dateLabel: "Tuesday",
    date: "29.12.2026",
    time: "15:10",
    gameNumber: "07",
    left: { key: "torriani", label: "2. Group Torriani" },
    right: { key: "cattini", label: "3. Group Cattini" },
  },
  {
    dateLabel: "Tuesday",
    date: "29.12.2026",
    time: "20:15",
    gameNumber: "08",
    left: { key: "cattini", label: "2. Group Cattini" },
    right: { key: "torriani", label: "3. Group Torriani" },
  },
];

const semiFinalMatches: Match[] = [
  {
    dateLabel: "Wednesday",
    date: "30.12.2026",
    time: "15:10",
    gameNumber: "09",
    left: { key: "cattini", label: "1. Group Cattini" },
    right: { key: "winner", label: "Winner Game 7" },
  },
  {
    dateLabel: "Wednesday",
    date: "30.12.2026",
    time: "20:15",
    gameNumber: "10",
    left: { key: "torriani", label: "1. Group Torriani" },
    right: { key: "winner", label: "Winner Game 8" },
  },
];

const finalMatches: Match[] = [
  {
    dateLabel: "Thursday",
    date: "31.12.2026",
    time: "12:10",
    gameNumber: "11",
    left: { key: "final", label: "Winner Game 10" },
    right: { key: "final", label: "Winner Game 9" },
  },
];

function ScheduleTeamName({ team }: { team: TeamToken }) {
  return <span className="inline-flex min-w-0 items-center justify-center gap-2">
    <span>{team.label}</span>
    {isTeamId(team.key) && <img src={`/images/logos/${team.key}_logo.png`} alt="" className="h-7 w-7 shrink-0 object-contain" />}
  </span>;
}

function TeamPill({
  team,
  selectedTeam,
}: {
  team: TeamToken;
  selectedTeam: string | null;
}) {
  const style = TEAM_STYLES[team.key];
  const isSelected =
    selectedTeam !== null &&
    ["hcd", "scl", "man", "usc", "fhc", "ilv"].includes(team.key) &&
    selectedTeam === team.key;

  return (
    <div
      className={`flex min-h-[46px] items-center justify-center px-4 text-center tag sm:min-h-[52px] sm:text-xs lg:text-[13px] ${ isSelected ? "ring-4 ring-volt ring-offset-2 ring-offset-white" : "" }`}
      style={{
        backgroundColor: style.bg,
        color: style.text,
        border: `1px solid ${style.border}`,
        clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0% 100%)",
      }}
      title={isSelected ? "Your selected team" : undefined}
    >
      <ScheduleTeamName team={team} />
    </div>
  );
}

function GameBadge({ number }: { number: string }) {
  return (
    <div className="flex h-[52px] w-[64px] shrink-0 overflow-hidden rounded-md border border-ink/10 bg-white">
      <div className="flex w-full flex-col items-center justify-center leading-none text-ink">
        <span className="tag">
          Game
        </span>
        <span className="mt-1 text-[24px] font-black italic">{number}</span>
      </div>
    </div>
  );
}

function ScheduleRow({
  match,
  showDate,
  selectedTeam,
  separatorBefore = false,
}: {
  match: Match;
  showDate: boolean;
  selectedTeam: string | null;
  separatorBefore?: boolean;
}) {
  return (
    <div className={`grid grid-cols-1 gap-3 lg:grid-cols-[140px_72px_1fr] lg:items-center ${separatorBefore ? "border-t border-ink/10 pt-6" : ""}`}>
      <div className="border-b border-ink/10 pb-3 lg:border-b-0 lg:pb-0">
        {showDate ? (
          <div>
            <p className="tag text-ink/60">
              {match.dateLabel}
            </p>
            <p className="mt-1 text-[22px] font-black leading-none text-ink">
              {match.date}
            </p>
          </div>
        ) : (
          <div className="hidden lg:block" />
        )}
      </div>

      <div className="flex flex-row items-center gap-3 lg:flex-col lg:items-center lg:gap-2">
        <span className="text-sm font-black text-ink/60">{match.time}</span>
        <GameBadge number={match.gameNumber} />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <TeamPill team={match.left} selectedTeam={selectedTeam} />
        <TeamPill team={match.right} selectedTeam={selectedTeam} />
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="display mb-4 mt-3 text-2xl text-ink sm:text-3xl">
      {children}
    </h2>
  );
}

export default function SchedulePage() {
  const [profile] = useState(readFanProfile);
  const selectedTeam = profile.team;

  return (
    <main data-team-theme={profile.team ?? undefined} style={fanThemeStyle(getFanTheme(selectedTeam))} className="min-h-svh bg-[var(--page)] px-4 pt-5 pb-24 text-ink sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1400px]"><FanQuestHeader profile={profile} /></div>
      <div className="rise mx-auto max-w-[1400px] rounded-[28px] bg-white p-5 shadow-[0_20px_80px_rgba(8,28,54,0.10)] sm:p-8 lg:p-10">
        <Link
          to="/home"
          className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-bold hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt"
        >
          <span aria-hidden="true">←</span> Back to Home
        </Link>
        {/* Header */}
        <header className="flex flex-col gap-6 border-b border-ink/10 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="display text-4xl sm:text-5xl lg:text-6xl">
              Game Schedule 2026
            </h1>
            <p className="mt-3 text-xl font-black uppercase tracking-wide text-ink sm:text-2xl">
              Eisstadion Davos
            </p>
          </div>

          <img
            src="/images/background/spengler_cup_black.png"
            alt="Spengler Cup Davos"
            className="h-20 w-20 object-contain sm:h-24 sm:w-24 lg:h-28 lg:w-28"
          />
        </header>

        {/* Preliminary round */}
        <section className="mt-8 space-y-6">
          {preliminaryMatches.map((match, index) => {
            const previous = preliminaryMatches[index - 1];
            const showDate = !previous || previous.date !== match.date;

            return (
              <ScheduleRow
                key={match.gameNumber}
                match={match}
                showDate={showDate}
                selectedTeam={selectedTeam}
                separatorBefore={showDate && index > 0}
              />
            );
          })}
        </section>

        {/* Pre-semis */}
        <section className="mt-12">
          <SectionTitle>Pre-Semifinals</SectionTitle>
          <div className="space-y-6">
            {preSemiMatches.map((match, index) => {
              const previous = preSemiMatches[index - 1];
              const showDate = !previous || previous.date !== match.date;

              return (
                <ScheduleRow
                  key={match.gameNumber}
                  match={match}
                  showDate={showDate}
                  selectedTeam={selectedTeam}
                  separatorBefore={showDate && index > 0}
                />
              );
            })}
          </div>
        </section>

        {/* Semis */}
        <section className="mt-12">
          <SectionTitle>Semifinals</SectionTitle>
          <div className="space-y-6">
            {semiFinalMatches.map((match, index) => {
              const previous = semiFinalMatches[index - 1];
              const showDate = !previous || previous.date !== match.date;

              return (
                <ScheduleRow
                  key={match.gameNumber}
                  match={match}
                  showDate={showDate}
                  selectedTeam={selectedTeam}
                  separatorBefore={showDate && index > 0}
                />
              );
            })}
          </div>
        </section>

        {/* Final */}
        <section className="mt-12">
          <SectionTitle>Final</SectionTitle>
          <div className="space-y-6">
            {finalMatches.map((match, index) => {
              const previous = finalMatches[index - 1];
              const showDate = !previous || previous.date !== match.date;

              return (
                <ScheduleRow
                  key={match.gameNumber}
                  match={match}
                  showDate={showDate}
                  selectedTeam={selectedTeam}
                  separatorBefore={showDate && index > 0}
                />
              );
            })}
          </div>
        </section>

        {/* Groups */}
        <section className="mt-14 border-t border-ink/10 pt-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div
                className="inline-flex min-h-[38px] items-center justify-center px-4 text-center tag"
                style={{
                  backgroundColor: TEAM_STYLES.torriani.bg,
                  color: TEAM_STYLES.torriani.text,
                  clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0% 100%)",
                }}
              >
                Group Torriani
              </div>
              <p className="tag text-ink sm:text-base">
                {(["scl", "man", "ilv"] as const).map((id) => <span key={id} className="inline-flex items-center mr-3 mb-2"><ScheduleTeamName team={{ key: id, label: TEAM_THEMES[id].name }} /></span>)}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div
                className="inline-flex min-h-[38px] items-center justify-center px-4 text-center tag"
                style={{
                  backgroundColor: TEAM_STYLES.cattini.bg,
                  color: TEAM_STYLES.cattini.text,
                  clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0% 100%)",
                }}
              >
                Group Cattini
              </div>
              <p className="tag text-ink sm:text-base">
                {(["hcd", "fhc", "usc"] as const).map((id) => <span key={id} className="inline-flex items-center mr-3 mb-2"><ScheduleTeamName team={{ key: id, label: TEAM_THEMES[id].name }} /></span>)}
              </p>
            </div>
          </div>
        </section>

        {/* Footer note */}
        <footer className="mt-8 flex flex-col gap-2 border-t border-ink/10 pt-5 tag text-ink/60 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {selectedTeam
              ? "Your selected team is highlighted in gold."
              : "Select a team in onboarding to highlight it here."}
          </span>
          <span>2026-06-04 / Subject to change</span>
        </footer>
      </div>
    </main>
  );
}
