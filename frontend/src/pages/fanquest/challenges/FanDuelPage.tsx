import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router";
import FanQuestLayout from "../../../components/FanQuestLayout";
import PlayerCard, { type CardTheme, type PlayerStats } from "../../../components/PlayerCard";
import { collectCards, designedCardImage, makeCardsGold, markCardImageMissing, useMissingCardImages } from "../../../lib/collectedCards";
import { CUP_LOGO, readFanProfile } from "../../../lib/fanProfile";
import { errorText, fetchFan, profileFromStorage, request, type Fan } from "../../../lib/fanApi";
import { CONFIDENCE, battleStats, buildBattles, formatScore, hiddenStats, hitschRemark, initials, instinctPoints, opponentOf, pickMatches, scoreName, statMaxima, statsShare, verdict, type Battle, type Confidence, type StatInfo, type StatKey } from "../../../lib/fanDuel";
import StatRadar from "./StatRadar";
import { ChallengeIntro, ChallengeTitle, HowToPlayButton, Mascot } from "./ChallengeKit";
import MomentClip, { MOMENT_LABEL, type PlayerMoments } from "./MomentClip";
import GameThanks from "./GameThanks";
import { cardStyle, teamLook } from "./playerCardLook";
import "./FanDuel.css";

// L2 Fan Duel: player against player. Each battle runs Choose → Compare → Hold to vote →
// Your pick in numbers. The real stats of the game come from GET /api/v1/players. The stats that
// decide a battle stay hidden until the result. Holding the card longer bets more instinct
// points; they stay on this page. Votes go to the server for the team bar and the fan split.

type Side = "left" | "right";
type Step = "choose" | "compare" | "vote" | "result";
type Level = "beginner" | "expert";

// Holding the card fills one meter in three stages: Hunch, Sure, Certain (the full hold).
const HOLD_MS = 2400;
const levelAt = (share: number) => (share >= 1 ? 3 : share >= 2 / 3 ? 2 : share >= 1 / 3 ? 1 : 0);
const confidenceLabel = (level: Confidence) => CONFIDENCE[level - 1].label;
const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0");

type Split = { battle: string; votes: number; picks: Record<string, number> };
// Below this the fan split says little (one of the votes is usually the fan's own), so it is left out.
const MIN_SPLIT_VOTES = 5;
const SIDES: Side[] = ["left", "right"];

function cardTheme(team: string): CardTheme {
  const look = teamLook(team);
  return { short: look.short, logo: look.logo ?? CUP_LOGO, page: look.bottom, surfaceRaised: look.top, accent: look.color, accentSoft: look.soft };
}

/** The designed card of a player where one is drawn, otherwise the stats card in team colours. */
function DuelCard({ player, showStats, badge }: { player: PlayerStats; showStats: boolean; badge?: string }) {
  const isMissing = useMissingCardImages();
  const drawn = designedCardImage(player.team_name, player.full_name);
  if (drawn && !isMissing(drawn)) return <span className="fd-art-card" style={cardStyle(teamLook(player.team_name))}>
    <img src={drawn} alt={`${player.full_name}, ${player.team_name}`} onError={() => markCardImageMissing(drawn)} />
    {badge && <span className="fd-card-badge">{badge}</span>}
  </span>;
  return <PlayerCard player={player} theme={cardTheme(player.team_name)} showStats={showStats} badge={badge} />;
}

function Avatar({ player, size = "md" }: { player: PlayerStats; size?: "sm" | "md" }) {
  const isMissing = useMissingCardImages();
  const drawn = designedCardImage(player.team_name, player.full_name);
  return <span className={`fd-avatar fd-avatar-${size}`} style={cardStyle(teamLook(player.team_name))} aria-hidden="true">
    {drawn && !isMissing(drawn) ? <img src={drawn} alt="" onError={() => markCardImageMissing(drawn)} /> : initials(player.full_name)}
  </span>;
}

function Progress({ battles, index }: { battles: Battle[]; index: number }) {
  return <div className="fd-steps" aria-label={`Battle ${index + 1} of ${battles.length}`}>
    <div className="fd-steps-bars" aria-hidden="true">{battles.map((item, at) => <span key={item.id} data-done={at <= index || undefined} />)}</div>
    <p className="fd-steps-label">BATTLE {index + 1} / {battles.length}</p>
  </div>;
}

/** Step 1: two cards without stats. */
function ChooseStep({ battle, pick, onPick }: { battle: Battle; pick: Side | undefined; onPick: (side: Side) => void }) {
  return <div className="fd-stage">
    <header className="fd-head">
      <p className="fd-step-word">CHOOSE</p>
      <p className="fd-battle-title">{battle.title}</p>
      <h2 className="fd-question">{battle.question}</h2>
      <p className="fd-sub">Go with your instinct, the stats come next.</p>
    </header>
    <div className="fd-cards" role="group" aria-label={battle.question}>
      {SIDES.map((side) => <button key={side} type="button" className="fd-card-pick" onClick={() => onPick(side)} aria-pressed={pick === side} data-picked={pick === side || undefined}>
        <DuelCard player={battle[side]} showStats={false} badge={pick === side ? "Your pick" : undefined} />
        <span className="fd-card-caption"><strong>{battle[side].full_name}</strong><span>{battle[side].team_name}</span></span>
      </button>)}
      <span className="fd-vs" aria-hidden="true">VS</span>
    </div>
  </div>;
}

/** A player's key moments from the Match Center; the fan switches between the two players. */
function MomentsPanel({ battle, pick }: { battle: Battle; pick: Side }) {
  const [side, setSide] = useState<Side>(pick);
  const [found, setFound] = useState<Partial<Record<Side, PlayerMoments | null>>>({});
  const [chosen, setChosen] = useState(0);
  useEffect(() => {
    let cancelled = false;
    for (const each of SIDES) {
      request<PlayerMoments>(`/api/v1/fan-duel/moments?player_id=${encodeURIComponent(battle[each].player_id)}`)
        .then((result) => { if (!cancelled) setFound((current) => ({ ...current, [each]: result })); })
        .catch(() => { if (!cancelled) setFound((current) => ({ ...current, [each]: null })); });
    }
    return () => { cancelled = true; };
  }, [battle]);
  const current = found[side];
  const moments = current?.moments ?? [];
  const moment = moments[Math.min(chosen, moments.length - 1)];
  // Nothing to show for either player: no section at all.
  if (SIDES.every((each) => found[each] === null || (found[each] && !found[each]!.moments.length))) return null;
  return <section className="fd-moments" aria-labelledby="fd-moments-title">
    <h3 id="fd-moments-title" className="fd-section-title">Key moments</h3>
    <div className="fd-tabs" role="tablist">
      {SIDES.map((each) => <button key={each} type="button" role="tab" aria-selected={side === each} className={`fd-tab fd-side-${each}`} onClick={() => { setSide(each); setChosen(0); }}>
        <i aria-hidden="true" />{battle[each].full_name}
      </button>)}
    </div>
    {current === undefined ? <div className="fd-moment-loading" aria-label="Loading moments" />
      : !moment || !current?.replay_player_id ? <p className="fd-moment-empty">No goal or shot by {battle[side].full_name} in the replay.</p>
      : <>
        <MomentClip key={`${side}-${moment.event_index}`} moment={moment} playerId={current.replay_player_id} label={battle[side].full_name} />
        {moments.length > 1 && <div className="fd-moment-pick">
          {moments.map((item, at) => <button key={item.event_index} type="button" className="fd-chip" aria-pressed={at === chosen} onClick={() => setChosen(at)}>{MOMENT_LABEL[item.role]}</button>)}
        </div>}
      </>}
  </section>;
}

/** Step 2: both players on one radar, their key moments, then Hitsch's remark: keep or switch. */
function CompareStep({ battle, stats, hidden, maxima, pick, teamId, onKeep, onSwitch }: { battle: Battle; stats: StatInfo[]; hidden: StatInfo[]; maxima: Record<StatKey, number>; pick: Side; teamId: string; onKeep: () => void; onSwitch: () => void }) {
  const [open, setOpen] = useState<StatKey>(stats[0].key);
  return <div className="fd-stage">
    <header className="fd-head">
      <p className="fd-step-word">COMPARE</p>
      <div className="fd-duo">
        {SIDES.map((side) => <div key={side} className={`fd-duo-player fd-side-${side}`} data-picked={pick === side || undefined}>
          <Avatar player={battle[side]} />
          <strong>{battle[side].full_name}</strong>
          {pick === side && <span className="fd-picked-tag">YOUR PICK</span>}
        </div>)}
      </div>
      <h2 className="fd-question">{battle.question}</h2>
      <p className="fd-sub">Tap a stat to compare.</p>
    </header>
    <StatRadar battle={battle} stats={stats} maxima={maxima} focus={pick} tags={{ [pick]: ["Your pick"] }} selected={open} onSelect={setOpen} />
    {hidden.length > 0 && <p className="fd-hidden">
      <span className="fd-hidden-title">Hidden until the result</span>
      {hidden.map((stat) => <span key={stat.key} className="fd-hidden-chip"><b aria-hidden="true">?</b>{stat.label}</span>)}
    </p>}
    <MomentsPanel battle={battle} pick={pick} />
    <div className="fd-hitsch" aria-live="polite">
      <Mascot teamId={teamId} pose={1} alt="Hitsch" className="fd-hitsch-mascot" />
      <p className="fd-hitsch-bubble"><strong>Hitsch:</strong> {hitschRemark(battle, pick, stats)}</p>
    </div>
    <div className="fd-sure">
      <button type="button" className="fd-pill" onClick={onKeep}>Stay with {battle[pick].full_name}</button>
      <button type="button" className="fd-ghost" onClick={onSwitch}>Switch to {battle[pick === "left" ? "right" : "left"].full_name}</button>
    </div>
  </div>;
}

/** Step 3: hold the picked card; the longer the hold, the bigger the bet. Release (or the full hold) flips it. */
function VoteStep({ battle, pick, onVote, onChange }: { battle: Battle; pick: Side; onVote: (confidence: Confidence) => void; onChange: () => void }) {
  const [progress, setProgress] = useState(0);
  const [locked, setLocked] = useState<Confidence | null>(null);
  const frame = useRef(0);
  const started = useRef(0);
  const holding = useRef(false);
  const share = useRef(0);
  const player = battle[pick];
  const look = teamLook(player.team_name);
  const reached = levelAt(progress);

  function lock(level: Confidence) {
    holding.current = false;
    window.cancelAnimationFrame(frame.current);
    setLocked(level);
    navigator.vibrate?.(30);
    window.setTimeout(() => onVote(level), 1300);
  }

  function start() {
    if (locked || holding.current) return;
    holding.current = true;
    started.current = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, (now - started.current) / HOLD_MS);
      // A short buzz each time the bet goes up a stage.
      if (levelAt(next) > levelAt(share.current)) navigator.vibrate?.(10);
      share.current = next;
      setProgress(next);
      if (next >= 1) return lock(3);
      frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
  }

  function stop() {
    if (!holding.current) return;
    holding.current = false;
    window.cancelAnimationFrame(frame.current);
    const level = levelAt(share.current);
    if (level) return lock(level as Confidence);
    share.current = 0;
    setProgress(0);
  }

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  const shown = locked ?? reached;
  return <div className="fd-stage fd-vote">
    <header className="fd-head">
      <p className="fd-step-word">{locked ? "LOCKED IN" : "VOTE"}</p>
      <p className="fd-sub">{locked ? "Let's see what the numbers say." : "Hold the card. The longer you hold, the more you bet."}</p>
    </header>
    <button
      type="button"
      className="fd-flip"
      data-holding={(progress > 0 && !locked) || undefined}
      data-done={locked || undefined}
      style={{ "--hold": progress } as CSSProperties}
      aria-label={`Hold to vote for ${player.full_name}. Hold longer to bet more.`}
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); start(); }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={(event) => { if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); start(); } }}
      onKeyUp={(event) => { if (event.key === " " || event.key === "Enter") stop(); }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="fd-flip-inner">
        <span className="fd-flip-front"><DuelCard player={player} showStats={false} /></span>
        <span className="fd-flip-back" style={cardStyle(look)}>
          {look.logo && <img className="fd-flip-mark" src={look.logo} alt="" />}
          <span className="fd-flip-team">{look.short}</span>
          <span className="fd-flip-stamp">MY<br />VOTE{locked && <small>{confidenceLabel(locked)}</small>}</span>
          <span className="fd-flip-player">
            <b>#{player.jersey_number ?? "–"}</b>
            <strong>{player.full_name}</strong>
          </span>
        </span>
      </span>
      <span className="fd-flip-ring" aria-hidden="true" />
      <span className="fd-flip-meter" aria-hidden="true"><span /></span>
    </button>
    <ol className="fd-conf-scale" aria-label="Your bet: points if right / if wrong">
      {CONFIDENCE.map((item) => <li key={item.level} data-reached={shown >= item.level || undefined} data-current={shown === item.level || undefined}>
        <strong>{item.label}</strong>
        <span>{signed(instinctPoints(true, item.level))} / {signed(instinctPoints(false, item.level))}</span>
      </li>)}
    </ol>
    <p className="fd-hold-label" aria-live="polite">{locked ? `Locked in: ${confidenceLabel(locked)}` : reached ? `Let go to bet: ${confidenceLabel(reached as Confidence)}` : "HOLD TO VOTE"}</p>
    <p className="fd-sub"><button type="button" className="fd-link" onClick={onChange} disabled={!!locked}>Back to compare</button></p>
  </div>;
}

/** How all fans voted on this pair, against what the stats said; shown once enough fans voted. */
function CrowdSplit({ battle, split }: { battle: Battle; split: Split | null | undefined }) {
  if (!split || split.votes < MIN_SPLIT_VOTES) return null;
  const left = Math.round(((split.picks[battle.left.player_id] ?? 0) / split.votes) * 100);
  const shares: Record<Side, number> = { left, right: 100 - left };
  const result = verdict(battle);
  const crowd: Side | "even" = left === 50 ? "even" : left > 50 ? "left" : "right";
  const line = crowd === "even" ? "The fans are split down the middle."
    : result.winner === "tie" || crowd === result.winner ? "Most fans read it like the stats."
    : `Most fans picked ${battle[crowd].full_name}, the stats picked ${battle[result.winner].full_name}.`;
  return <section className="fd-crowd" aria-labelledby="fd-crowd-title">
    <h3 id="fd-crowd-title" className="fd-section-title">How the fans voted</h3>
    <div className="fd-crowd-bar" aria-hidden="true">
      {SIDES.map((side) => <span key={side} className={`fd-side-${side}`} style={{ width: `${shares[side]}%` }} />)}
    </div>
    <div className="fd-crowd-names">
      {SIDES.map((side) => <span key={side} className={`fd-side-${side}`}><strong>{shares[side]}%</strong> {battle[side].full_name}</span>)}
    </div>
    <p className="fd-sub">{line} {split.votes} {split.votes === 1 ? "vote" : "votes"} so far.</p>
  </section>;
}

/** Step 4: both players on the radar, the stats winner on top, and how the pick did. */
function ResultStep({ battle, stats, maxima, pick, confidence, split, level, last, onNext }: { battle: Battle; stats: StatInfo[]; maxima: Record<StatKey, number>; pick: Side; confidence: Confidence; split: Split | null | undefined; level: Level; last: boolean; onNext: () => void }) {
  const [open, setOpen] = useState<StatKey>(battle.stat);
  const right = pickMatches(battle, pick);
  const result = verdict(battle);
  const label = scoreName(battle).toLowerCase();
  const earned = instinctPoints(right, confidence);
  const winner: Side = result.winner === "tie" ? pick : result.winner;
  const tagsOf = (side: Side) => [...(result.winner === side || result.winner === "tie" ? ["Stats winner"] : []), ...(pick === side ? ["Your pick"] : [])];
  return <div className="fd-stage">
    <header className="fd-head">
      <p className="fd-step-word">YOUR PICK IN NUMBERS</p>
      <h2 className="fd-battle-title" data-right={right || undefined}>{right ? "Your instinct was right!" : "The stats saw it differently"}</h2>
      <div className="fd-duo">
        {SIDES.map((side) => <div key={side} className={`fd-duo-player fd-side-${side}`} data-picked={winner === side || undefined}>
          <Avatar player={battle[side]} />
          <strong>{battle[side].full_name}</strong>
          {tagsOf(side).map((tag) => <span key={tag} className={tag === "Stats winner" ? "fd-winner-tag" : "fd-picked-tag"}>{tag.toUpperCase()}</span>)}
        </div>)}
      </div>
      <p className="fd-bet" data-right={right || undefined}>
        <span>{confidenceLabel(confidence)}{right ? " and right" : " but wrong"}</span>
        <strong>{signed(earned)} instinct {Math.abs(earned) === 1 ? "point" : "points"}</strong>
      </p>
      <p className="fd-sub">
        {result.winner !== "tie" ? <>{battle[result.winner].full_name} leads on {label}, {formatScore(battle, Math.max(result.left, result.right))} to {formatScore(battle, Math.min(result.left, result.right))}.</>
          : <>Dead level on {label}: both have {formatScore(battle, result.left)}.</>}
        {" "}{battle[winner].full_name} is ahead in {statsShare(battle, winner, stats)}% of the stats.
      </p>
    </header>
    <StatRadar battle={battle} stats={stats} maxima={maxima} focus={winner} tags={{ left: tagsOf("left"), right: tagsOf("right") }} selected={open} onSelect={setOpen} />
    {/* What a stat means helps beginners; a combined score's formula is news to everyone. */}
    {(level === "beginner" || battle.score.length > 1) && <p className="fd-sub text-center">{battle.explain}</p>}
    <CrowdSplit battle={battle} split={split?.battle === battle.id ? split : undefined} />
    <div className="fd-actions">
      <button type="button" className="fd-pill" onClick={onNext}>{last ? "See my result" : "Next battle"}</button>
      <Link to="/players" className="fd-ghost">See more stats</Link>
    </div>
  </div>;
}

type TeamRate = { team: string; fans: number; votes: number; match_rate: number };

/** Team against team: how often each team's fans matched the stats, own team marked. */
function TeamBar({ teams, own, note }: { teams: TeamRate[] | null; own: string; note: string }) {
  return <section className="fd-teams" aria-labelledby="fd-teams-title">
    <h3 id="fd-teams-title" className="fd-section-title">Team instinct</h3>
    <p className="fd-sub">How often each team's fans matched the stats, in all Fan Duels so far.</p>
    {teams === null ? <div className="fd-moment-loading fd-teams-loading" aria-label="Loading the team bar" />
      : teams.length === 0 ? <p className="fd-sub">No votes counted yet. Yours could be the first.</p>
      : <ol className="fd-team-list">
        {teams.map((row) => {
          const look = teamLook(row.team);
          const share = Math.round(row.match_rate * 100);
          return <li key={row.team} data-own={row.team === own || undefined} style={cardStyle(look)}>
            <span className="fd-team-name">
              {look.logo && <img src={look.logo} alt="" />}
              <strong>{row.team}</strong>
              {row.team === own && <em>Your team</em>}
            </span>
            <span className="fd-team-track" aria-hidden="true"><span style={{ width: `${share}%` }} /></span>
            <span className="fd-team-value">{share}%<small>{row.fans} {row.fans === 1 ? "fan" : "fans"}</small></span>
          </li>;
        })}
      </ol>}
    {note && <p className="fd-team-note">{note}</p>}
  </section>;
}

export default function FanDuelPage() {
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  const [fan, setFan] = useState<Fan | null>(null);
  // undefined while loading, null when the stats could not be loaded.
  const [players, setPlayers] = useState<PlayerStats[] | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [introOpen, setIntroOpen] = useState(true);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<Step>("choose");
  const [pick, setPick] = useState<Side | undefined>(undefined);
  const [votes, setVotes] = useState<Side[]>([]);
  const [bets, setBets] = useState<Confidence[]>([]);
  // How all fans voted on the current pair; undefined while loading, null when it failed.
  const [split, setSplit] = useState<Split | null | undefined>(undefined);
  const [round, setRound] = useState(0);
  // The team bar after the last battle; null while loading or when it could not be loaded.
  const [teamBar, setTeamBar] = useState<TeamRate[] | null>(null);
  // Why the fan's votes did not count for the team (guests and unverified accounts).
  const [voteNote, setVoteNote] = useState("");
  const [gold, setGold] = useState(0);
  // Cards this duel added to the collection, told once on the final screen.
  const [newCards, setNewCards] = useState(0);

  const team = fan?.team ?? profile.team;
  const level: Level = (fan?.level ?? profile.level) === "expert" ? "expert" : "beginner";
  const teamId = personalization.team ?? "hcd";

  const load = useCallback(async () => {
    try {
      setPlayers(await request<PlayerStats[]>("/api/v1/players"));
    } catch (cause) {
      setPlayers(null);
      setError(errorText(cause, "The player stats could not be loaded."));
    }
  }, []);

  useEffect(() => {
    void load();
    void fetchFan().then(setFan).catch(() => setFan(null));
  }, [load]);

  // The fan's team on the left; a neutral fan (or a team without stats) gets the two teams of the game.
  const { left, right, battles } = useMemo(() => {
    if (!players?.length) return { left: team, right: null, battles: [] as Battle[] };
    const home = players.some((player) => player.team_name === team) ? team : opponentOf(team, players);
    const away = home ? opponentOf(home, players) : null;
    // Only players with a drawn card play: the plain stats card looks like a different game.
    const drawn = players.filter((player) => designedCardImage(player.team_name, player.full_name));
    return { left: home, right: away, battles: home && away ? buildBattles(drawn, home, away, level) : [] };
  }, [players, team, level]);

  const battle = battles[index];
  const stats = battle ? battleStats(battle, level) : [];
  const visible = battle ? battleStats(battle, level, false) : [];
  const hidden = battle ? hiddenStats(battle, level) : [];
  const maxima = useMemo(() => statMaxima(players ?? []), [players]);
  const finished = battles.length > 0 && index >= battles.length;
  const matched = votes.filter((side, at) => battles[at] && pickMatches(battles[at], side)).length;
  const instinct = votes.reduce((sum, side, at) => sum + (battles[at] ? instinctPoints(pickMatches(battles[at], side), bets[at] ?? 1) : 0), 0);

  function vote(confidence: Confidence) {
    if (!battle || !pick) return;
    setVotes((current) => [...current.slice(0, index), pick]);
    setBets((current) => [...current.slice(0, index), confidence]);
    setSplit(undefined);
    const chosen = battle[pick];
    const added = collectCards([{ team: chosen.team_name, name: chosen.full_name, jersey: chosen.jersey_number }]);
    if (added) setNewCards((count) => count + added);
    setStep("result");
    // The server checks the pick against the stats and counts it for the fan's team.
    request("/api/v1/fan-duel/votes", {
      method: "POST",
      body: JSON.stringify({ battle: battle.id, players: [battle.left.player_id, battle.right.player_id], pick: chosen.player_id }),
    }).catch((cause: { status?: number }) => {
      if (cause.status === 401 || cause.status === 403) setVoteNote(`Sign up and verify your email so your votes count for ${team}.`);
    }).finally(() => {
      // After the vote, so the fan's own vote is in the split.
      const pair = SIDES.map((side) => `players=${encodeURIComponent(battle[side].player_id)}`).join("&");
      request<Omit<Split, "battle">>(`/api/v1/fan-duel/split?battle=${battle.id}&${pair}`)
        .then((found) => setSplit({ ...found, battle: battle.id }))
        .catch(() => setSplit(null));
    });
  }

  function next() {
    const last = index + 1 >= battles.length;
    setIndex((value) => value + 1);
    setPick(undefined);
    setStep("choose");
    if (!last) return;
    // A perfect duel turns the cards of every picked player gold.
    if (votes.length === battles.length && votes.every((side, at) => pickMatches(battles[at], side))) {
      setGold(makeCardsGold(votes.map((side, at) => ({ team: battles[at][side].team_name, name: battles[at][side].full_name, jersey: battles[at][side].jersey_number }))) || votes.length);
    }
    setTeamBar(null);
    request<TeamRate[]>("/api/v1/fan-duel/teams").then(setTeamBar).catch(() => setTeamBar([]));
  }

  function restart() {
    setGold(0);
    setNewCards(0);
    setVotes([]);
    setBets([]);
    setIndex(0);
    setPick(undefined);
    setStep("choose");
    setRound((value) => value + 1);
  }

  const headline = matched === battles.length ? "You read the game perfectly!"
    : matched * 2 > battles.length ? "Your instinct beat the stats!"
    : matched === 0 ? "The stats saw it all differently"
    : "The stats had a few surprises";

  const main = introOpen ? <ChallengeIntro
    teamId={teamId}
    pose={2}
    poseAlt="Hitsch waving hello"
    lead={`Player against player${right ? `, ${left} against ${right}` : ""}. Who was better tonight? Go with your instinct, the stats come next.`}
    steps={[
      { title: "Choose", text: "Each battle asks one question, like who scored the most goals tonight. Tap the player card you believe in." },
      { title: "Compare", text: "Both players on the radar and their key moments on the rink. The stats that decide the battle stay hidden. Hitsch adds his view: stay or switch?" },
      { title: "Bet and flip", text: "Hold the card to bet: a hunch, sure or certain. The surer you are, the more instinct points you win, or lose. Your team gets a share of every right call. A perfect duel turns your cards gold." },
    ]}
    note="All stats come from the 2025 final, HC Davos against U.S. Collegiate Selects."
    onStart={() => setIntroOpen(false)}
  />
    : players === undefined ? <p className="py-10 text-paper/75">Loading the players …</p>
    : players === null ? <div className="py-10">
      <h3 className="display text-2xl">The players did not load</h3>
      <p className="mt-3 max-w-md text-paper/75">{error || "Please try again."}</p>
      <button type="button" onClick={() => { setPlayers(undefined); setError(""); void load(); }} className="mt-5 min-h-12 rounded-full border border-white/25 px-5 font-bold hover:bg-white/10">Try again</button>
    </div>
    : battles.length === 0 ? <div className="py-10">
      <h3 className="display text-2xl sm:text-3xl">No Fan Duel right now</h3>
      <p className="mt-3 max-w-md text-paper/75">There are not enough player stats for a duel yet. Warm up with Goal or Not until then.</p>
      <button type="button" onClick={() => navigate("/challenges/goal-or-not")} className="mt-6 min-h-12 rounded-full bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Play Goal or Not</button>
    </div>
    : finished ? <div className="fd-stage" aria-live="polite">
      <header className="fd-head">
        <p className="fd-step-word">FAN DUEL · RESULT</p>
        <h2 className="fd-battle-title">{headline}</h2>
        <p className="fd-sub">Your instinct matched the stats in <strong className="font-mono text-paper">{matched}</strong> of {battles.length} battles.</p>
        <p className="fd-total" data-negative={instinct < 0 || undefined}><strong>{signed(instinct)}</strong> instinct points</p>
      </header>
      <ol className="fd-recap">
        {battles.map((item, at) => {
          const chosen = item[votes[at]];
          const hit = pickMatches(item, votes[at]);
          return <li key={item.id} data-right={hit || undefined} style={{ "--at": at } as CSSProperties}>
            <Avatar player={chosen} size="sm" />
            <span className="min-w-0">
              <strong className="block">{item.title}</strong>
              <span className="text-sm text-paper/75">You picked {chosen.full_name} · {confidenceLabel(bets[at] ?? 1)} · {signed(instinctPoints(hit, bets[at] ?? 1))}</span>
            </span>
            <span className="fd-recap-mark" aria-label={hit ? "Matched the stats" : "Did not match the stats"}>{hit ? "✓" : "✗"}</span>
          </li>;
        })}
      </ol>
      {newCards > 0 && <p className="fd-collected text-center">{newCards === 1 ? "1 new card" : `${newCards} new cards`} in your collection.</p>}
      {gold > 0 && <p className="fd-gold-note">Perfect duel! Your picked players' cards turned <strong>gold</strong> in your collection.</p>}
      <TeamBar teams={teamBar} own={team} note={voteNote} />
      <div className="fd-actions">
        <button type="button" className="fd-pill" onClick={restart}>Play again</button>
        <Link to="/players" className="fd-ghost">My card collection</Link>
      </div>
    </div>
    : battle ? <div className="fd-screen" key={`${round}-${battle.id}-${step}`}>
      <div className="fd-topline">
        <Progress battles={battles} index={index} />
        <HowToPlayButton game="Fan Duel" onClick={() => setIntroOpen(true)} />
      </div>
      {step === "choose" && <ChooseStep battle={battle} pick={pick} onPick={(side) => { setPick(side); setStep("compare"); }} />}
      {step === "compare" && pick && <CompareStep battle={battle} stats={visible} hidden={hidden} maxima={maxima} pick={pick} teamId={teamId} onKeep={() => setStep("vote")} onSwitch={() => setPick(pick === "left" ? "right" : "left")} />}
      {step === "vote" && pick && <VoteStep battle={battle} pick={pick} onVote={vote} onChange={() => setStep("compare")} />}
      {step === "result" && pick && <ResultStep battle={battle} stats={stats} maxima={maxima} pick={pick} confidence={bets[index] ?? 1} split={split} level={level} last={index + 1 >= battles.length} onNext={next} />}
    </div>
    : null;

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Fan Duel">
      <div className="fanquest-body ck-game-page fd-page stagger mx-auto max-w-[1280px]">
        <div className="ck-game-header">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <ChallengeTitle game="duel" />
            {right && !introOpen && <p className="mt-2 text-base text-paper/75">{left} vs {right} · Player battles</p>}
          </div>
        </div>
        <div className="ck-game-layout ck-game-finished" data-stage={introOpen ? "rules" : "playing"}>
          <section className="ck-main fan-glass rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {main}
          </section>
        </div>
      </div>
      <GameThanks
        play={finished ? { key: `duel-${round}-${matched}`, game: "duel", points: 0, won: matched * 2 > battles.length, message: `Your instinct matched the stats in ${matched} of ${battles.length} battles: ${signed(instinct)} instinct points.`, detail: "Your instinct beat the stats in a Fan Duel." } : null}
        team={team}
        teamId={teamId}
        delay={900}
      />
    </FanQuestLayout>
  );
}
