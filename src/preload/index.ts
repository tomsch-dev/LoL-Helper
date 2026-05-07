import { contextBridge, ipcRenderer } from 'electron';

type RiotLookupInput = {
  gameName: string;
  tagLine: string;
  region?: string;
  platform?: string;
};

contextBridge.exposeInMainWorld('lolHelper', {
  lookupProfile: (input: RiotLookupInput) => ipcRenderer.invoke('riot:lookup-profile', input),
  refreshLiveLobby: (input: Pick<RiotLookupInput, 'region' | 'platform'>) =>
    ipcRenderer.invoke('riot:refresh-live-lobby', input),
});
