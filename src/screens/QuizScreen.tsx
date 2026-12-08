import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  RefreshCw,
  Rocket,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { ChibiComicBubble } from '../components/ChibiAvatar';
import { CELESTIAL_BODIES, SPACE_BADGES } from '../data/solarSystemData';
import {
  ChibiExpression,
  ChibiProfile,
  QUIZ_MODE_INFO,
  QuizMode,
  QuizUiState,
} from '../models/solarModels';
import { triggerHaptic } from '../platform/bridge';

interface QuizScreenProps {
  chibiProfile: ChibiProfile;
  quizState: QuizUiState;
  bestQuizScore: number;
  unlockedBadgeIds: Set<string>;
  onStartGalacticQuiz: () => void;
  onStartTrueFalseQuiz: () => void;
  onStartPlanetQuiz: (planetId: string) => void;
  onSelectAnswer: (optionIndex: number) => void;
  onNextQuestion: () => void;
  onExitQuiz: () => void;
}

export const QuizScreen: React.FC<QuizScreenProps> = ({
  chibiProfile,
  quizState,
  bestQuizScore,
  unlockedBadgeIds,
  onStartGalacticQuiz,
  onStartTrueFalseQuiz,
  onStartPlanetQuiz,
  onSelectAnswer,
  onNextQuestion,
  onExitQuiz,
}) => {
  if (!quizState.isPlaying) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-8 pt-4 sm:px-6">
        <ChibiComicBubble
          profile={chibiProfile}
          expression={ChibiExpression.CHEERING}
          badgeText="Sfida Spaziale"
          headline="Pronto a metterti alla prova?"
          dialogue="Rispondi alle mie domande divertenti sul Sistema Solare! Ogni risposta giusta ti avvicina al grado di Comandante Galattico!"
        />

        {/* Main Quiz Modes */}
        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              void triggerHaptic('medium');
              onStartGalacticQuiz();
            }}
            className="flex items-center justify-between gap-4 rounded-3xl border-2 border-[#FFB703]/80 bg-[#17224A] p-5 text-left transition-colors hover:bg-[#202F63]"
          >
            <div>
              <p className="font-mono text-xs font-bold text-[#FFB703]">
                Record: {bestQuizScore} risposte giuste
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#F6F8FF]">
                {QUIZ_MODE_INFO[QuizMode.GALACTIC_CHALLENGE].title}
              </h2>
              <p className="mt-1 text-sm text-[#B7C3E8]">
                {QUIZ_MODE_INFO[QuizMode.GALACTIC_CHALLENGE].subtitle}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFB703] text-[#121629]">
              <Play className="h-6 w-6" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic('medium');
              onStartTrueFalseQuiz();
            }}
            className="flex items-center justify-between gap-4 rounded-3xl border-2 border-[#00E5FF]/80 bg-[#17224A] p-5 text-left transition-colors hover:bg-[#202F63]"
          >
            <div>
              <p className="font-mono text-xs font-bold text-[#00E5FF]">Modalità Lampo</p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#F6F8FF]">
                {QUIZ_MODE_INFO[QuizMode.TRUE_OR_FALSE].title}
              </h2>
              <p className="mt-1 text-sm text-[#B7C3E8]">
                {QUIZ_MODE_INFO[QuizMode.TRUE_OR_FALSE].subtitle}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00E5FF] text-[#121629]">
              <Zap className="h-6 w-6" />
            </div>
          </button>
        </div>

        {/* Quiz by Planet */}
        <section className="rounded-3xl border border-[#394D8F] bg-[#17224A] p-5">
          <h2 className="font-display text-xl font-bold text-[#F6F8FF]">
            Quiz Mirato sul Pianeta
          </h2>
          <p className="mt-1 text-sm text-[#B7C3E8]">
            Scegli un mondo specifico per ricevere domande dedicate.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {CELESTIAL_BODIES.map((body) => (
              <button
                key={body.id}
                type="button"
                onClick={() => {
                  void triggerHaptic('light');
                  onStartPlanetQuiz(body.id);
                }}
                className="min-h-[42px] rounded-xl border border-[#394D8F] bg-[#0F1733] px-3.5 py-2 text-xs font-bold text-[#F6F8FF] transition-colors hover:border-[#FFB703] hover:text-[#FFB703] whitespace-nowrap"
              >
                {body.name}
              </button>
            ))}
          </div>
        </section>

        {/* Space Badges */}
        <section className="rounded-3xl border border-[#394D8F] bg-[#17224A] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#F6F8FF]">
              <Award className="h-5 w-5 text-[#FFB703]" />
              <span>Medaglie Spaziali</span>
            </h2>
            <span className="font-mono text-xs font-bold tabular-nums text-[#2CEAA3]">
              {unlockedBadgeIds.size}/{SPACE_BADGES.length} sbloccate
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {SPACE_BADGES.map((badge) => {
              const unlocked = unlockedBadgeIds.has(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`flex items-center gap-3.5 rounded-2xl border p-3.5 ${
                    unlocked
                      ? 'border-[#2CEAA3]/70 bg-[#0F1733]'
                      : 'border-[#394D8F]/50 bg-[#0F1733]/60 opacity-65'
                  }`}
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: unlocked ? badge.accentColor : '#17224A',
                      color: unlocked ? '#121629' : '#B7C3E8',
                    }}
                  >
                    {unlocked ? <Trophy className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold text-[#F6F8FF]">
                      {badge.title}
                    </p>
                    <p className="text-xs text-[#B7C3E8]">{badge.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (quizState.isFinished) {
    const total = quizState.questions.length;
    const ratio = total > 0 ? quizState.score / total : 0;
    const rank =
      ratio >= 0.85
        ? 'Comandante Galattico'
        : ratio >= 0.6
          ? 'Pilota Interplanetario'
          : 'Cadetto Spaziale';

    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-8 pt-6 sm:px-6">
        <ChibiComicBubble
          profile={chibiProfile}
          expression={ratio >= 0.6 ? ChibiExpression.CHEERING : ChibiExpression.HAPPY}
          badgeText="Missione Completata"
          headline={`Grado raggiunto: ${rank}!`}
          dialogue={
            ratio >= 0.85
              ? 'Incredibile! Conosci il Sistema Solare come un vero astronomo della NASA!'
              : ratio >= 0.6
                ? 'Ottimo lavoro! Sei quasi pronto a comandare la tua astronave tra i pianeti!'
                : 'Bel tentativo! Esplora le schede dei pianeti e riprova: diventerai imbattibile!'
          }
        />

        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-3xl border border-[#2CEAA3]/70 bg-[#17224A] p-5 text-center">
            <p className="text-xs font-bold text-[#B7C3E8]">Punteggio Finale</p>
            <p className="mt-1 font-mono text-4xl font-bold tabular-nums text-[#2CEAA3]">
              {quizState.score}/{total}
            </p>
          </div>
          <div className="rounded-3xl border border-[#FFB703]/70 bg-[#17224A] p-5 text-center">
            <p className="text-xs font-bold text-[#B7C3E8]">Serie Migliore</p>
            <p className="mt-1 flex items-center justify-center gap-1.5 font-mono text-4xl font-bold tabular-nums text-[#FFB703]">
              <Flame className="h-7 w-7 text-[#FB8500]" />
              {quizState.maxStreak}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              if (quizState.mode === QuizMode.TRUE_OR_FALSE) onStartTrueFalseQuiz();
              else onStartGalacticQuiz();
            }}
            className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FFB703] px-5 py-3 text-sm font-bold text-[#121629] hover:bg-[#ffc633]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Gioca Ancora</span>
          </button>
          <button
            type="button"
            onClick={onExitQuiz}
            className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#394D8F] bg-[#17224A] px-5 py-3 text-sm font-bold text-[#F6F8FF] hover:bg-[#202F63]"
          >
            <Rocket className="h-4 w-4 text-[#00E5FF]" />
            <span>Torna ai Quiz</span>
          </button>
        </div>
      </div>
    );
  }

  const question = quizState.questions[quizState.currentIndex];
  if (!question) return null;
  const answered = quizState.selectedOptionIndex !== null;
  const isCorrect = quizState.selectedOptionIndex === question.correctIndex;
  const progressPct = Math.round(
    ((quizState.currentIndex + (answered ? 1 : 0)) / quizState.questions.length) * 100
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-8 pt-4 sm:px-6">
      {/* Quiz Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold text-[#00E5FF]">
            {quizState.targetPlanetName
              ? `Quiz su ${quizState.targetPlanetName}`
              : QUIZ_MODE_INFO[quizState.mode].title}
          </p>
          <p className="font-mono text-sm font-bold tabular-nums text-[#F6F8FF]">
            Domanda {quizState.currentIndex + 1} di {quizState.questions.length} · Punti:{' '}
            <span className="text-[#2CEAA3]">{quizState.score}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onExitQuiz}
          aria-label="Esci dal quiz"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#394D8F] bg-[#17224A] text-[#B7C3E8] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0F1733]">
        <div
          className="h-full rounded-full bg-[#00E5FF] transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="rounded-3xl border border-[#394D8F] bg-[#17224A] p-6">
        <h2 className="font-display text-xl font-bold leading-snug text-[#F6F8FF] sm:text-2xl">
          {question.question}
        </h2>

        <div className="mt-5 space-y-3">
          {question.options.map((option, idx) => {
            let style =
              'border-[#394D8F] bg-[#0F1733] text-[#F6F8FF] hover:border-[#00E5FF] hover:bg-[#202F63]';
            if (answered) {
              if (idx === question.correctIndex) {
                style = 'border-[#2CEAA3] bg-[#2CEAA3]/20 text-[#2CEAA3]';
              } else if (idx === quizState.selectedOptionIndex) {
                style = 'border-[#FF4D8D] bg-[#FF4D8D]/20 text-[#FF4D8D]';
              } else {
                style = 'border-[#394D8F]/40 bg-[#0F1733]/60 text-[#B7C3E8] opacity-60';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={answered}
                onClick={() => {
                  void triggerHaptic(idx === question.correctIndex ? 'success' : 'light');
                  onSelectAnswer(idx);
                }}
                className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition-colors ${style}`}
              >
                <span>{option}</span>
                {answered && idx === question.correctIndex && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2CEAA3]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Bubble + Next */}
      {answered && (
        <ChibiComicBubble
          profile={chibiProfile}
          expression={isCorrect ? ChibiExpression.CHEERING : ChibiExpression.THINKING}
          badgeText={isCorrect ? 'Risposta Esatta' : 'Suggerimento Spaziale'}
          headline={isCorrect ? 'Fantastico!' : 'Quasi! Ecco il segreto:'}
          dialogue={isCorrect ? question.chibiRightComment : question.chibiWrongHint}
          footer={
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  void triggerHaptic('light');
                  onNextQuestion();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FFB703] px-5 py-2.5 text-sm font-bold text-[#121629] hover:bg-[#ffc633]"
              >
                <span>
                  {quizState.currentIndex + 1 >= quizState.questions.length
                    ? 'Vedi Risultato'
                    : 'Prossima Domanda'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          }
        />
      )}
    </div>
  );
};
