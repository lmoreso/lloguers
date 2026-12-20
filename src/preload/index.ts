import { contextBridge, ipcRenderer } from 'electron'
import type {
  Config,
  Immoble,
  ImmobleDades,
  Inquili,
  InquiliDades,
  Resultat,
  ConfigObtinguda,
  Contracte,
  CandidatsSignant,
  ContracteDades,
  ContracteLlistat,
  DocumentContracte,
  DocumentDades,
  ImmobleAmbContractes,
  DocumentImmoble,
  DocumentImmobleDades,
  DadesExportacio,
  ResultatExportacio,
  ResultatCartes,
  TipusCartes,
  ColumnaIFilesExport,
  RevisioDades,
  RevisioLlistat,
  RevisioLloguer,
  RelacioRepresentant,
  Representant,
  RepresentantDades,
  Propietari,
  PropietariDades,
  PropietariImmoble,
  NomPropietariImmoble,
  RepresentantPropietari
} from '../shared/tipus'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  inmobles: {
    obtenir: (): Promise<Resultat<Immoble[]>> => ipcRenderer.invoke('inmobles:obtenir'),
    obtenirUn: (id: number): Promise<Resultat<Immoble | null>> =>
      ipcRenderer.invoke('inmobles:obtenirUn', id),
    crear: (dades: ImmobleDades): Promise<Resultat<Immoble>> =>
      ipcRenderer.invoke('inmobles:crear', dades),
    actualitzar: (id: number, dades: ImmobleDades): Promise<Resultat<void>> =>
      ipcRenderer.invoke('inmobles:actualitzar', id, dades),
    eliminar: (id: number): Promise<Resultat<void>> => ipcRenderer.invoke('inmobles:eliminar', id)
  },
  inquilins: {
    obtenir: (): Promise<Resultat<Inquili[]>> => ipcRenderer.invoke('inquilins:obtenir'),
    obtenirUn: (id: number): Promise<Resultat<Inquili | null>> =>
      ipcRenderer.invoke('inquilins:obtenirUn', id),
    crear: (dades: InquiliDades): Promise<Resultat<Inquili>> =>
      ipcRenderer.invoke('inquilins:crear', dades),
    actualitzar: (id: number, dades: InquiliDades): Promise<Resultat<void>> =>
      ipcRenderer.invoke('inquilins:actualitzar', id, dades),
    eliminar: (id: number): Promise<Resultat<void>> => ipcRenderer.invoke('inquilins:eliminar', id)
  },
  config: {
    obtenir: (): Promise<Resultat<ConfigObtinguda>> => ipcRenderer.invoke('config:obtenir'),
    desar: (config: Partial<Config>): Promise<Resultat<void>> =>
      ipcRenderer.invoke('config:desar', config)
  },
  contractes: {
    obtenir: (idInmoble: number): Promise<Resultat<ContracteLlistat[]>> =>
      ipcRenderer.invoke('contractes:obtenir', idInmoble),
    ultims: (): Promise<Resultat<ImmobleAmbContractes[]>> =>
      ipcRenderer.invoke('contractes:ultims'),
    tots: (): Promise<Resultat<ImmobleAmbContractes[]>> => ipcRenderer.invoke('contractes:tots'),
    obtenirUn: (id: number): Promise<Resultat<Contracte | null>> =>
      ipcRenderer.invoke('contractes:obtenirUn', id),
    ultimImmoble: (id: number): Promise<Resultat<ContracteLlistat | null>> =>
      ipcRenderer.invoke('contractes:ultimImmoble', id),
    obtenirUnExt: (id: number): Promise<Resultat<ContracteLlistat | null>> =>
      ipcRenderer.invoke('contractes:obtenirUnExt', id),
    crear: (dades: ContracteDades): Promise<Resultat<Contracte>> =>
      ipcRenderer.invoke('contractes:crear', dades),
    actualitzar: (id: number, dades: ContracteDades): Promise<Resultat<void>> =>
      ipcRenderer.invoke('contractes:actualitzar', id, dades),
    eliminar: (id: number): Promise<Resultat<void>> =>
      ipcRenderer.invoke('contractes:eliminar', id),
    candidatsSignant: (
      idInmoble: number,
      idContracte: number | null
    ): Promise<Resultat<CandidatsSignant>> =>
      ipcRenderer.invoke('contractes:candidatsSignant', idInmoble, idContracte)
  },
  documents: {
    obtenir: (idContracte: number): Promise<Resultat<DocumentContracte[]>> =>
      ipcRenderer.invoke('documents:obtenir', idContracte),
    adjuntar: (
      idContracte: number,
      dades: DocumentDades,
      titolDialeg: string
    ): Promise<Resultat<DocumentContracte[]>> =>
      ipcRenderer.invoke('documents:adjuntar', idContracte, dades, titolDialeg),
    actualitzar: (id: number, dades: DocumentDades): Promise<Resultat<void>> =>
      ipcRenderer.invoke('documents:actualitzar', id, dades),
    eliminar: (id: number): Promise<Resultat<void>> => ipcRenderer.invoke('documents:eliminar', id),
    obrir: (id: number): Promise<Resultat<void>> => ipcRenderer.invoke('documents:obrir', id)
  },
  app: {
    versio: (): Promise<Resultat<string>> => ipcRenderer.invoke('app:versio'),
    obrirEnllac: (url: string): Promise<Resultat<void>> =>
      ipcRenderer.invoke('app:obrirEnllac', url),
    sortir: (): Promise<Resultat<void>> => ipcRenderer.invoke('app:sortir')
  },
  documentsImmoble: {
    obtenir: (idInmoble: number): Promise<Resultat<DocumentImmoble[]>> =>
      ipcRenderer.invoke('documentsImmoble:obtenir', idInmoble),
    adjuntar: (
      idInmoble: number,
      dades: DocumentImmobleDades,
      titolDialeg: string
    ): Promise<Resultat<DocumentImmoble[]>> =>
      ipcRenderer.invoke('documentsImmoble:adjuntar', idInmoble, dades, titolDialeg),
    actualitzar: (id: number, dades: DocumentImmobleDades): Promise<Resultat<void>> =>
      ipcRenderer.invoke('documentsImmoble:actualitzar', id, dades),
    eliminar: (id: number): Promise<Resultat<void>> =>
      ipcRenderer.invoke('documentsImmoble:eliminar', id),
    obrir: (id: number): Promise<Resultat<void>> => ipcRenderer.invoke('documentsImmoble:obrir', id)
  },
  exportacio: {
    csv: (dades: DadesExportacio): Promise<Resultat<ResultatExportacio>> =>
      ipcRenderer.invoke('exportacio:csv', dades),

    ods: (dades: DadesExportacio): Promise<Resultat<ResultatExportacio>> =>
      ipcRenderer.invoke('exportacio:ods', dades),

    xlsx: (dades: DadesExportacio): Promise<Resultat<ResultatExportacio>> =>
      ipcRenderer.invoke('exportacio:xlsx', dades)
  },
  cartes: {
    // Escriu el fitxer fix de les cartes (~/Lloguers/cartes/<tipus>.<ext>): la ruta la decideix el Main.
    actualitzar: (
      tipus: TipusCartes,
      dades: ColumnaIFilesExport
    ): Promise<Resultat<ResultatCartes>> => ipcRenderer.invoke('cartes:actualitzar', tipus, dades)
  },
  revisions: {
    obtenir: (idContracte: number): Promise<Resultat<RevisioLloguer[]>> =>
      ipcRenderer.invoke('revisions:obtenir', idContracte),
    llistat: (nomesPendents: boolean): Promise<Resultat<RevisioLlistat[]>> =>
      ipcRenderer.invoke('revisions:llistat', nomesPendents),
    crear: (idContracte: number, dades: RevisioDades): Promise<Resultat<RevisioLloguer>> =>
      ipcRenderer.invoke('revisions:crear', idContracte, dades),
    actualitzar: (id: number, dades: RevisioDades): Promise<Resultat<void>> =>
      ipcRenderer.invoke('revisions:actualitzar', id, dades),
    eliminar: (id: number): Promise<Resultat<void>> => ipcRenderer.invoke('revisions:eliminar', id)
  },
  representants: {
    obtenir: (): Promise<Resultat<Representant[]>> => ipcRenderer.invoke('representants:obtenir'),
    obtenirUn: (id: number): Promise<Resultat<Representant | null>> =>
      ipcRenderer.invoke('representants:obtenirUn', id),
    dePropietari: (idPropietari: number): Promise<Resultat<RelacioRepresentant[]>> =>
      ipcRenderer.invoke('representants:dePropietari', idPropietari),
    perPropietari: (): Promise<Resultat<RepresentantPropietari[]>> =>
      ipcRenderer.invoke('representants:perPropietari'),
    crear: (dades: RepresentantDades): Promise<Resultat<Representant>> =>
      ipcRenderer.invoke('representants:crear', dades),
    actualitzar: (id: number, dades: RepresentantDades): Promise<Resultat<void>> =>
      ipcRenderer.invoke('representants:actualitzar', id, dades),
    eliminar: (id: number): Promise<Resultat<void>> =>
      ipcRenderer.invoke('representants:eliminar', id)
  },
  propietaris: {
    obtenir: (): Promise<Resultat<Propietari[]>> => ipcRenderer.invoke('propietaris:obtenir'),
    obtenirUn: (id: number): Promise<Resultat<Propietari | null>> =>
      ipcRenderer.invoke('propietaris:obtenirUn', id),
    crear: (
      dades: PropietariDades,
      representants: RelacioRepresentant[]
    ): Promise<Resultat<Propietari>> =>
      ipcRenderer.invoke('propietaris:crear', dades, representants),
    actualitzar: (
      id: number,
      dades: PropietariDades,
      representants: RelacioRepresentant[]
    ): Promise<Resultat<void>> =>
      ipcRenderer.invoke('propietaris:actualitzar', id, dades, representants),
    eliminar: (id: number): Promise<Resultat<void>> =>
      ipcRenderer.invoke('propietaris:eliminar', id),
    deImmoble: (idInmoble: number): Promise<Resultat<PropietariImmoble[]>> =>
      ipcRenderer.invoke('propietaris:deImmoble', idInmoble),
    nomsPerImmoble: (): Promise<Resultat<NomPropietariImmoble[]>> =>
      ipcRenderer.invoke('propietaris:nomsPerImmoble'),
    desarDeImmoble: (idInmoble: number, files: PropietariImmoble[]): Promise<Resultat<void>> =>
      ipcRenderer.invoke('propietaris:desarDeImmoble', idInmoble, files)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
