import { useState } from 'react';
import Button from '../../components/Button';

interface PromptProps {
  originalUrl: string;
  domain: string;
  onProceed: (minutes: number, reason?: string) => void;
  onBlock: () => void;
  onSaveLater: () => void;
}

const IntentionalityPrompt: React.FC<PromptProps> = ({
  // @ts-ignore
  originalUrl,
  domain,
  onProceed,
  onBlock,
  onSaveLater
}) => {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState<string>('');
  const [breakMinutes, setBreakMinutes] = useState<number>(5);
  const [showCustomDuration, setShowCustomDuration] = useState(false);

  const reasons = [
    'I need this for work/research',
    'Taking a quick break',
    'Looking up specific information',
    'Educational content',
    'Other (specify below)'
  ];

  const breakDurationOptions = [
    { label: '5 minutes', value: 5 },
    { label: '10 minutes', value: 10 },
    { label: '15 minutes', value: 15 },
    { label: '30 minutes', value: 30 },
    { label: 'Custom', value: -1 }
  ];

  const handleProceed = () => {
    if (selectedReason || customReason) {
      const finalReason = selectedReason === 'Other (specify below)' ? customReason : selectedReason;
      const minutes = selectedReason === 'Taking a quick break' ? breakMinutes : 5;
      
      onProceed(minutes, finalReason);
    }
  };

  const handleReasonChange = (reason: string) => {
    setSelectedReason(reason);
    // Reset break duration to default when switching reasons
    if (reason !== 'Taking a quick break') {
      setBreakMinutes(5);
      setShowCustomDuration(false);
    }
  };

  const handleDurationChange = (value: number) => {
    if (value === -1) {
      setShowCustomDuration(true);
      setBreakMinutes(5);
    } else {
      setShowCustomDuration(false);
      setBreakMinutes(value);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">⏸️</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Hold on a moment
          </h1>
          <p className="text-gray-600">
            You're about to visit <span className="font-semibold text-primary-600">{domain}</span>
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Take a moment to consider: is this aligned with your current goals?
          </p>
        </div>

        <div className="space-y-4 mb-6">
          <p className="text-sm font-medium text-gray-700">
            What's your intention for visiting this site?
          </p>
          
          <div className="space-y-2">
            {reasons.map((reason) => (
              <label key={reason} className="flex items-center">
                <input
                  type="radio"
                  name="reason"
                  value={reason}
                  checked={selectedReason === reason}
                  onChange={(e) => handleReasonChange(e.target.value)}
                  className="mr-3 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700">{reason}</span>
              </label>
            ))}
          </div>

          {selectedReason === 'Taking a quick break' && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <p className="text-sm font-medium text-gray-700 mb-3">
                How long do you need for your break?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {breakDurationOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleDurationChange(option.value)}
                    className={`px-3 py-2 text-sm rounded-md transition-colors ${
                      (!showCustomDuration && breakMinutes === option.value) || 
                      (showCustomDuration && option.value === -1)
                        ? 'bg-primary-600 text-white'
                        : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {showCustomDuration && (
                <div className="mt-3">
                  <label className="text-xs text-gray-600">
                    Enter minutes (1-60):
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(Math.min(60, Math.max(1, parseInt(e.target.value) || 5)))}
                    className="mt-1 w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
              )}
              <p className="text-xs text-gray-500 mt-2">
                After this time, focus mode will resume automatically.
              </p>
            </div>
          )}

          {selectedReason === 'Other (specify below)' && (
            <textarea
              placeholder="Please specify your reason..."
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-md text-sm focus:ring-primary-500 focus:border-primary-500"
              rows={3}
            />
          )}
        </div>

        <div className="space-y-3">
          <Button
            variant="primary"
            onClick={handleProceed}
            disabled={!selectedReason && !customReason}
            className="w-full"
          >
            {selectedReason === 'Taking a quick break' 
              ? `Continue for ${breakMinutes} minute${breakMinutes !== 1 ? 's' : ''}`
              : `Continue to ${domain}`
            }
          </Button>
          
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              onClick={onSaveLater}
              className="text-sm"
            >
              📌 Save for Later
            </Button>
            <Button
              variant="ghost"
              onClick={onBlock}
              className="text-sm"
            >
              🚫 Stay Focused
            </Button>
          </div>
        </div>

        <div className="mt-6 text-center">
          <p className="text-xs text-gray-500">
            This pause helps you make intentional choices about your time
          </p>
        </div>
      </div>
    </div>
  );
};

export default IntentionalityPrompt;
