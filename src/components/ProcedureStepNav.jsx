import { AlertTriangle, ArrowLeft, ArrowRight, Check, Lock } from 'lucide-react'

export function ProcedureStepper({ steps, activeStep, onStepChange, lockedAfterStep = null }) {
  const totalSteps = steps.length
  const progressPercent = totalSteps > 1 ? ((activeStep - 1) / (totalSteps - 1)) * 100 : 100

  return (
    <div className="wizard-stepper-wrap">
      <div className="wizard-stepper" role="tablist" aria-label="Etapas do procedimento">
        {steps.map((step, index) => {
          const stepNumber = index + 1
          const isLocked = lockedAfterStep !== null && stepNumber > lockedAfterStep
          const isActive = stepNumber === activeStep
          const isDone = !isLocked && stepNumber < activeStep
          const stateClass = isLocked ? 'locked' : isActive ? 'active' : isDone ? 'done' : 'pending'

          return (
            <button
              key={step.title}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={isLocked}
              className={`wizard-step ${stateClass}`}
              onClick={() => !isLocked && onStepChange(stepNumber)}
            >
              <span className="wizard-step-badge" aria-hidden="true">
                {isLocked ? <Lock size={13} /> : isDone ? <Check size={14} /> : `0${stepNumber}`}
              </span>
              <span className="wizard-step-meta">
                <small>ETAPA {stepNumber}</small>
                <strong>{step.title}</strong>
                {step.short && <em>{step.short}</em>}
              </span>
            </button>
          )
        })}
      </div>

      <div className="wizard-progress-row">
        <span>
          Etapa <strong>{activeStep}</strong> de <strong>{totalSteps}</strong>
        </span>
        <div className="wizard-progress-track" aria-hidden="true">
          <div className="wizard-progress-fill" style={{ width: `${Math.max(8, progressPercent)}%` }} />
        </div>
        <span>{Math.round((activeStep / totalSteps) * 100)}%</span>
      </div>
    </div>
  )
}

export function ProcedureStepFooter({
  activeStep,
  totalSteps,
  nextStepTitle,
  onPrev,
  onNext,
  canAdvance = true,
  blockedReason = '',
}) {
  const isFirst = activeStep <= 1
  const isLast = activeStep >= totalSteps

  return (
    <div className="wizard-footer">
      {!canAdvance && blockedReason && (
        <div className="wizard-blocked-hint">
          <AlertTriangle size={15} />
          <span>{blockedReason}</span>
        </div>
      )}

      <div className="wizard-footer-actions">
        <button
          type="button"
          className="wizard-nav-btn"
          onClick={onPrev}
          disabled={isFirst}
        >
          <ArrowLeft size={15} />
          Etapa anterior
        </button>

        <span className="wizard-step-pill">
          Etapa {activeStep} de {totalSteps}
        </span>

        {isLast ? (
          <span className="wizard-final-badge">
            <Check size={14} />
            Etapa final do procedimento
          </span>
        ) : (
          <button
            type="button"
            className="wizard-nav-btn primary"
            onClick={onNext}
            disabled={!canAdvance}
          >
            <span>{nextStepTitle ? `Etapa ${activeStep + 1}: ${nextStepTitle}` : 'Próxima etapa'}</span>
            <ArrowRight size={15} />
          </button>
        )}
      </div>
    </div>
  )
}
