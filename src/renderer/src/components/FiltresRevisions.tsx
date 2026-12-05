import {
  Button,
  CloseButton,
  Fieldset,
  Group,
  SegmentedControl,
  Stack,
  Text,
  TextInput
} from '@mantine/core'
import { IconCalendarX, IconSearch } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { CampData } from './CampData'
import { ESTATS_REVISIONS, rangDelMes, rangEnviades, rangInvers } from '../utils/filtresRevisions'
import type { FiltresRevisions } from '../utils/filtresRevisions'

interface Props {
  filtres: FiltresRevisions
  onCanvi: (filtres: FiltresRevisions) => void
  total: number // files de l'opció triada, abans del text i del rang
  visibles: number // files que es veuen
}

// Caixa de filtres de la pantalla "Revisions de lloguer". No llegeix res de la BD: només edita l'objecte de filtres.
function FiltresRevisions({ filtres, onCanvi, total, visibles }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const invers = rangInvers(filtres)
  return (
    <Fieldset
      legend={
        <Group gap={4}>
          <span style={{ fontWeight: 700 }}>{t('comu.filtres')} - </span>
          <Text size="sm" c="dimmed">
            {t('revisions.global.comptador', { visibles, total })}
          </Text>
        </Group>
      }
      mb={8}
    >
      <Stack gap="sm">
        <SegmentedControl
          style={{ alignSelf: 'flex-start' }}
          value={filtres.estat}
          onChange={(valor) => {
            const estat = ESTATS_REVISIONS.find((e) => e === valor)
            if (!estat) return
            // En triar "Enviades", el rang passa a ser del mes actual al mes vinent.
            onCanvi(
              estat === 'enviades'
                ? { ...filtres, estat, ...rangEnviades() }
                : { ...filtres, estat }
            )
          }}
          data={ESTATS_REVISIONS.map((e) => ({
            value: e,
            label: t(`revisions.global.estats.${e}`)
          }))}
        />
        <Group align="flex-start" gap="md">
          <TextInput
            miw={220}
            label={t('revisions.global.filtres.inquilins')}
            placeholder={t('revisions.global.filtres.cerca')}
            leftSection={<IconSearch size={16} />}
            value={filtres.inquilins}
            onChange={(e) => onCanvi({ ...filtres, inquilins: e.currentTarget.value })}
            rightSection={
              filtres.inquilins !== '' && (
                <CloseButton
                  size="sm"
                  aria-label={t('revisions.global.filtres.netejarInquilins')}
                  onClick={() => onCanvi({ ...filtres, inquilins: '' })}
                />
              )
            }
          />
          <CampData
            clearable
            w={160}
            label={t('revisions.global.filtres.desDe')}
            value={filtres.desDe}
            onChange={(v) => onCanvi({ ...filtres, desDe: v })}
          />
          <CampData
            clearable
            w={160}
            label={t('revisions.global.filtres.finsA')}
            value={filtres.finsA}
            error={invers ? t('revisions.global.filtres.rangInvers') : undefined}
            onChange={(v) => onCanvi({ ...filtres, finsA: v })}
          />
          {/* Els botons s'alineen amb els camps (el marge compensa l'alçada de l'etiqueta). */}
          <Group gap="xs" mt={25}>
            <Button variant="default" onClick={() => onCanvi({ ...filtres, ...rangDelMes(0) })}>
              {t('revisions.global.filtres.aquestMes')}
            </Button>
            <Button variant="default" onClick={() => onCanvi({ ...filtres, ...rangDelMes(1) })}>
              {t('revisions.global.filtres.mesVinent')}
            </Button>
            <Button
              variant="default"
              leftSection={<IconCalendarX size={16} />}
              disabled={filtres.desDe === null && filtres.finsA === null}
              onClick={() => onCanvi({ ...filtres, desDe: null, finsA: null })}
            >
              {t('revisions.global.filtres.netejarRang')}
            </Button>
          </Group>
        </Group>
      </Stack>
    </Fieldset>
  )
}

export default FiltresRevisions
