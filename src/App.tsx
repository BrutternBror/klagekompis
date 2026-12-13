import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useSettings } from './db/hooks';
import { AddReceiptScreen } from './screens/AddReceiptScreen';
import { EditItemScreen } from './screens/EditItemScreen';
import { HomeScreen } from './screens/HomeScreen';
import { AboutAssessmentsScreen, AboutScreen, PrivacyScreen } from './screens/InfoScreens';
import { ItemScreen } from './screens/ItemScreen';
import { ComplaintScreen } from './screens/complaint/ComplaintScreen';
import { ReminderScreen } from './screens/complaint/ReminderScreen';
import { SentScreen } from './screens/complaint/SentScreen';
import { EscalateScreen } from './screens/reply/EscalateScreen';
import { ReplyScreen } from './screens/reply/ReplyScreen';
import { VerdictScreen } from './screens/reply/VerdictScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';

/** Shows the welcome screen the first time the app opens. */
function FirstVisitGate({ children }: { children: ReactNode }) {
  const settings = useSettings();
  if (settings === undefined) return null;
  if (!settings.welcomeSeen) return <Navigate to="/velkommen" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/velkommen" element={<WelcomeScreen />} />
        <Route
          path="/"
          element={
            <FirstVisitGate>
              <HomeScreen />
            </FirstVisitGate>
          }
        />
        <Route path="/legg-til" element={<AddReceiptScreen />} />
        <Route path="/vare/:id" element={<ItemScreen />} />
        <Route path="/vare/:id/rediger" element={<EditItemScreen />} />
        <Route path="/vare/:id/klag" element={<ComplaintScreen />} />
        <Route path="/vare/:id/sendt" element={<SentScreen />} />
        <Route path="/vare/:id/purring" element={<ReminderScreen />} />
        <Route path="/vare/:id/svar" element={<ReplyScreen />} />
        <Route path="/vare/:id/vurdering" element={<VerdictScreen />} />
        <Route path="/vare/:id/forbrukertilsynet" element={<EscalateScreen />} />
        <Route path="/innstillinger" element={<SettingsScreen />} />
        <Route path="/om" element={<AboutScreen />} />
        <Route path="/personvern" element={<PrivacyScreen />} />
        <Route path="/om-vurderingene" element={<AboutAssessmentsScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
