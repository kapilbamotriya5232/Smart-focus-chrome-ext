import { useState } from 'react';
import Button from '../../components/Button';

interface PromptProps {
  originalUrl: string;
  domain: string;
  onProceed: () => void;
  onBlock: () => void;
  onSaveLater: () => void;
}

const IntentionalityPrompt: React.FC<PromptProps> = ({
  originalUrl,
  domain,
  onProceed,
  onBlock,
  onSaveLater
}) => {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState<string>('');

  const reasons = [
    'I need this for work/research',
    'Taking a quick break (5 minutes)',
    'Looking up specific information',
    'Educational content',
    'Other (specify below)'
  ];

  const handleProceed = () => {
    if (selectedReason || customReason) {
      // Log the reason for analytics
      chrome.runtime.sendMessage({
        type: 'LOG_INTENTIONAL_ACCESS',
        data: {
          domain,
          reason: selectedReason === 'Other (specify below)' ? customReason : selectedReason,
          timestamp: new Date().toISOString()
        }
      });
      onProceed();
    }
  };

  const handleSaveLater = () => {
    chrome.runtime.sendMessage({
      type: 'SAVE_FOR_LATER',
      data: {
        url: originalUrl,
        domain,
        timestamp: new Date().toISOString()
      }
    });
    onSaveLater();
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
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="mr-3 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700">{reason}</span>
              </label>
            ))}
          </div>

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
            Continue to {domain}
          </Button>
          
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              onClick={handleSaveLater}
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