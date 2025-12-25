import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { MarketDashboard } from './components/MarketDashboard';
import { ReportView } from './components/ReportView';
import { SchedulerModal } from './components/SchedulerModal';
import { Report, ScheduleConfig } from './types';
import { generateMarketReport } from './services/geminiService';

const App: React.FC = () => {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSchedulerOpen, setIsSchedulerOpen] = useState(false);
  
  // Initialize schedule config from localStorage or default
  const [scheduleConfig, setScheduleConfig] = useState<ScheduleConfig>(() => {
    const saved = localStorage.getItem('marketMorning_schedule');
    return saved ? JSON.parse(saved) : {
      isEnabled: false,
      time: "09:00",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri"]
    };
  });

  // Save schedule changes
  const handleSaveSchedule = (config: ScheduleConfig) => {
    setScheduleConfig(config);
    localStorage.setItem('marketMorning_schedule', JSON.stringify(config));
    
    // Simulate setting a notification
    if (config.isEnabled) {
      if ('Notification' in window) {
         Notification.requestPermission().then(permission => {
           if (permission === 'granted') {
             // Just a confirmation for the demo
             new Notification("스케줄 설정 완료", {
               body: `매일 ${config.time}에 미국 증시 브리핑을 받아보실 수 있습니다.`
             });
           }
         });
      } else {
        alert(`${config.time}에 알림이 예약되었습니다.`);
      }
    }
  };

  const handleApiKeySelect = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio) {
      try {
        await aistudio.openSelectKey();
      } catch (e) {
        console.error("API Key selection cancelled or failed", e);
      }
    } else {
      alert("이 환경에서는 API Key 선택 기능을 지원하지 않습니다.");
    }
  };

  const handleGenerateReport = async () => {
    setLoading(true);
    try {
      // 1. Check if API Key is selected
      const aistudio = (window as any).aistudio;
      if (aistudio) {
        const hasKey = await aistudio.hasSelectedApiKey();
        if (!hasKey) {
          await aistudio.openSelectKey();
        }
      }

      // 2. Generate Report
      const data = await generateMarketReport();
      setReport(data);
    } catch (error: any) {
      console.error(error);
      
      // 3. Retry logic for specific API Key error
      if (error.toString().includes("Requested entity was not found") && (window as any).aistudio) {
        try {
          // Reset/Reselect key
          await (window as any).aistudio.openSelectKey();
          // Retry operation
          const data = await generateMarketReport();
          setReport(data);
          return;
        } catch (retryError) {
          console.error("Retry failed", retryError);
        }
      }

      alert("보고서를 생성하지 못했습니다. API Key를 확인하고 다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  // Mock checking if it's 9 AM (for demo purposes, check on mount)
  useEffect(() => {
    if (scheduleConfig.isEnabled) {
      const now = new Date();
      const [hours, minutes] = scheduleConfig.time.split(':').map(Number);
      
      // If it's roughly the scheduled time, trigger a toast or auto-fetch
      if (now.getHours() === hours && Math.abs(now.getMinutes() - minutes) < 5) {
        console.log("Scheduled time reached");
      }
    }
  }, [scheduleConfig]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <Header 
        onOpenScheduler={() => setIsSchedulerOpen(true)} 
        onOpenApiKey={handleApiKeySelect}
        isScheduled={scheduleConfig.isEnabled}
      />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="mb-8">
           <h2 className="text-3xl font-bold text-slate-900">오늘의 증시 대시보드</h2>
           <p className="text-slate-500 mt-2">미국 시장 실시간 스냅샷 및 글로벌 인사이트</p>
        </div>

        <MarketDashboard indices={report?.marketIndices} />
        
        <div id="report-section" className="mt-8">
          <ReportView 
            report={report} 
            loading={loading} 
            onGenerate={handleGenerateReport} 
          />
        </div>
      </main>

      <SchedulerModal 
        isOpen={isSchedulerOpen}
        onClose={() => setIsSchedulerOpen(false)}
        onSave={handleSaveSchedule}
        currentConfig={scheduleConfig}
      />
    </div>
  );
};

export default App;