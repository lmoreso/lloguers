import { SegmentedControl } from '@mantine/core'
import { FORMATS_EXPORTACIO } from '../../../shared/tipus'
import type { FormatExportacio } from '../../../shared/tipus'
import { esFormatExportacio } from '../../../shared/validacions'
import { esOk } from '../utils/resultat'

interface Props {
  format: FormatExportacio
  onCanviar: (format: FormatExportacio) => void
}

// Format del fitxer de les cartes (~/Lloguers/cartes/<tipus>.<ext>). Es desa a l'instant, com la posició del menú. Les
// etiquetes són el nom del format en majúscules (ODS, XLSX, CSV): no es tradueixen.
function SelectorFormatCartes({ format, onCanviar }: Props): React.JSX.Element {
  async function canviar(valor: string): Promise<void> {
    if (!esFormatExportacio(valor)) return

    const resposta = await window.api.config.desar({ formatCartes: valor })
    if (!esOk(resposta)) return

    onCanviar(valor)
  }

  return (
    <SegmentedControl
      style={{ alignSelf: 'flex-start' }}
      value={format}
      onChange={canviar}
      data={FORMATS_EXPORTACIO.map((f) => ({ value: f, label: f.toUpperCase() }))}
    />
  )
}

export default SelectorFormatCartes
