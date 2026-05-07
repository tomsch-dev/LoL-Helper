import { contextBridge, ipcRenderer } from 'electron';

type RiotLookupInput = {
  gameName: string;
  tagLine: string;
  region?: string;
  platform?: string;
};

contextBridge.exposeInMainWorld('lolHelper', {
  lookupProfile: (input: RiotLookupInput) => ipcRenderer.invoke('riot:lookup-profile', input),
});
