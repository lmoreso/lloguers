import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  Config,
  ConfigObtinguda,
  Contracte,
  CandidatsSignant,
  ContracteDades,
  ContracteLlistat,
  DocumentContracte,
  DocumentDades,
  Immoble,
  ImmobleDades,
  Inquili,
  InquiliDades,
  Resultat,
  ImmobleAmbContractes,
  DocumentImmoble,
  DocumentImmobleDades,
  DadesExportacio,
  ResultatExportacio,
  ResultatCartes,
  TipusCartes,
  ColumnaIFilesExport,
  RevisioLloguer,
  RevisioLlistat,
  RevisioDades,
  RelacioRepresentant,
  Representant,
  RepresentantDades,
  Propietari,
  PropietariDades,
  PropietariImmoble,
  NomPropietariImmoble,
  RepresentantPropietari
} from '../shared/tipus'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      inmobles: {
        obtenir: () => Promise<Resultat<Immoble[]>>
        obtenirUn: (id: number) => Promise<Resultat<Immoble | null>>
        crear: (dades: ImmobleDades) => Promise<Resultat<Immoble>>
        actualitzar: (id: number, dades: ImmobleDades) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
      }
      inquilins: {
        obtenir: () => Promise<Resultat<Inquili[]>>
        obtenirUn: (id: number) => Promise<Resultat<Inquili | null>>
        crear: (dades: InquiliDades) => Promise<Resultat<Inquili>>
        actualitzar: (id: number, dades: InquiliDades) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
      }
      config: {
        obtenir: () => Promise<Resultat<ConfigObtinguda>>
        desar: (config: Partial<Config>) => Promise<Resultat<void>>
      }
      contractes: {
        obtenir: (idInmoble: number) => Promise<Resultat<ContracteLlistat[]>>
        ultims: () => Promise<Resultat<ImmobleAmbContractes[]>>
        tots: () => Promise<Resultat<ImmobleAmbContractes[]>>
        ultimImmoble: (id: number) => Promise<Resultat<ContracteLlistat | null>>
        obtenirUnExt: (id: number) => Promise<Resultat<ContracteLlistat | null>>
        obtenirUn: (id: number) => Promise<Resultat<Contracte | null>>
        crear: (dades: ContracteDades) => Promise<Resultat<Contracte>>
        actualitzar: (id: number, dades: ContracteDades) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
        candidatsSignant: (
          idInmoble: number,
          idContracte: number | null
        ) => Promise<Resultat<CandidatsSignant>>
      }
      documents: {
        obtenir: (idContracte: number) => Promise<Resultat<DocumentContracte[]>>
        adjuntar: (
          idContracte: number,
          dades: DocumentDades,
          titolDialeg: string
        ) => Promise<Resultat<DocumentContracte[]>>
        actualitzar: (id: number, dades: DocumentDades) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
        obrir: (id: number) => Promise<Resultat<void>>
      }
      app: {
        versio: () => Promise<Resultat<string>>
        obrirEnllac: (url: string) => Promise<Resultat<void>>
        sortir: () => Promise<Resultat<void>>
      }
      documentsImmoble: {
        obtenir: (idInmoble: number) => Promise<Resultat<DocumentImmoble[]>>
        adjuntar: (
          idInmoble: number,
          dades: DocumentImmobleDades,
          titolDialeg: string
        ) => Promise<Resultat<DocumentImmoble[]>>
        actualitzar: (id: number, dades: DocumentImmobleDades) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
        obrir: (id: number) => Promise<Resultat<void>>
      }
      exportacio: {
        csv: (dades: DadesExportacio) => Promise<Resultat<ResultatExportacio>>
        ods: (dades: DadesExportacio) => Promise<Resultat<ResultatExportacio>>
        xlsx: (dades: DadesExportacio) => Promise<Resultat<ResultatExportacio>>
      }
      cartes: {
        actualitzar: (
          tipus: TipusCartes,
          dades: ColumnaIFilesExport
        ) => Promise<Resultat<ResultatCartes>>
      }
      revisions: {
        obtenir: (idContracte: number) => Promise<Resultat<RevisioLloguer[]>>
        llistat: (nomesPendents: boolean) => Promise<Resultat<RevisioLlistat[]>>
        crear: (idContracte: number, dades: RevisioDades) => Promise<Resultat<RevisioLloguer>>
        actualitzar: (id: number, dades: RevisioDades) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
      }
      representants: {
        obtenir: () => Promise<Resultat<Representant[]>>
        obtenirUn: (id: number) => Promise<Resultat<Representant | null>>
        // Els representants d'un propietari, amb els textos de cada relació, en l'ordre desat.
        dePropietari: (idPropietari: number) => Promise<Resultat<RelacioRepresentant[]>>
        // Tots els representants de tots els propietaris (per a la llista de Propietaris).
        perPropietari: () => Promise<Resultat<RepresentantPropietari[]>>
        crear: (dades: RepresentantDades) => Promise<Resultat<Representant>>
        actualitzar: (id: number, dades: RepresentantDades) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
      }
      propietaris: {
        obtenir: () => Promise<Resultat<Propietari[]>>
        obtenirUn: (id: number) => Promise<Resultat<Propietari | null>>
        // El propietari i els seus representants (ids, en ordre) es desen en una sola transacció.
        crear: (
          dades: PropietariDades,
          representants: RelacioRepresentant[]
        ) => Promise<Resultat<Propietari>>
        actualitzar: (
          id: number,
          dades: PropietariDades,
          representants: RelacioRepresentant[]
        ) => Promise<Resultat<void>>
        eliminar: (id: number) => Promise<Resultat<void>>
        deImmoble: (idInmoble: number) => Promise<Resultat<PropietariImmoble[]>>
        nomsPerImmoble: () => Promise<Resultat<NomPropietariImmoble[]>>
        desarDeImmoble: (idInmoble: number, files: PropietariImmoble[]) => Promise<Resultat<void>>
      }
    }
  }
}
