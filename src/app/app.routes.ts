import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'voice-assistant',
    loadComponent: () => import('./voice-assistant/voice-assistant.component').then(m => m.VoiceAssistantComponent)
  },
  {
    path: '',
    redirectTo: '/voice-assistant',
    pathMatch: 'full'
  }
];
