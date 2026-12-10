import { Badge, Stack } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import {
  avisos,
  cartaPendent,
  devolucioPendent,
  faltaSignant,
  faltenDocuments,
  ingresPendent
} from '../utils/avisosContracte'
import type { ConfigObtinguda, ContracteLlistat } from '../../../shared/tipus'

interface Props {
  contracte: ContracteLlistat
  config: ConfigObtinguda
}

// Etiquetes d'avís d'un contracte, apilades. Compartit per la llista de contractes d'un immoble
// i per la vista "Contractes".
function AvisosContracte({ contracte: c, config }: Props): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <Stack gap={4} align="flex-start">
      {avisos(c, config).map((a) => (
        <Badge key={a.clau} color={a.estat === 'caducat' ? 'red' : 'orange'}>
          {t(`contractes.avisos.${a.clau}.${a.estat}`)}
        </Badge>
      ))}
      {cartaPendent(c) && <Badge color="orange">{t('contractes.avisos.cartaPendent')}</Badge>}
      {ingresPendent(c) && <Badge color="orange">{t('contractes.avisos.ingresPendent')}</Badge>}
      {faltenDocuments(c) && <Badge color="orange">{t('contractes.avisos.documents')}</Badge>}
      {faltaSignant(c) && <Badge color="orange">{t('contractes.avisos.faltaSignant')}</Badge>}
      {devolucioPendent(c) && (
        <Badge color="yellow">{t('contractes.avisos.devolucioPendent')}</Badge>
      )}
    </Stack>
  )
}

export default AvisosContracte
