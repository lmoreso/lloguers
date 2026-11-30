import { Button, Group, Stack, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useTranslation } from 'react-i18next'
import { emailValid, ibanValid } from '../../../shared/dadesPersona'
import { buitANull } from '../utils/formulari'
import { esOk } from '../utils/resultat'
import type { Representant, RepresentantDades } from '../../../shared/tipus'

interface Props {
  representant: Representant | null // null = nou representant
  onTancar: () => void
  onDesat: () => void
}

// Contingut de la finestra d'alta i edició d'un representant.
function FormulariRepresentant({ representant, onTancar, onDesat }: Props): React.JSX.Element {
  const { t } = useTranslation()

  const form = useForm({
    initialValues: {
      nom: representant?.nom ?? '',
      cognoms: representant?.cognoms ?? '',
      nif: representant?.nif ?? '',
      telefon: representant?.telefon ?? '',
      email: representant?.email ?? '',
      iban: representant?.iban ?? ''
    },
    validate: {
      nom: (v, vals) =>
        !v.trim() && !vals.cognoms.trim() ? t('representants.validacio.nomOCognoms') : null,
      email: (v) => (!v.trim() || emailValid(v) ? null : t('representants.validacio.email')),
      iban: (v) => (!v.trim() || ibanValid(v) ? null : t('representants.validacio.iban'))
    }
  })

  async function desar(valors: typeof form.values): Promise<void> {
    // L'IBAN el normalitza el Main (sense espais i en majúscules).
    const dades: RepresentantDades = {
      nom: buitANull(valors.nom),
      cognoms: buitANull(valors.cognoms),
      nif: buitANull(valors.nif),
      telefon: buitANull(valors.telefon),
      email: buitANull(valors.email),
      iban: buitANull(valors.iban)
    }
    const correcte = representant
      ? esOk(await window.api.representants.actualitzar(representant.id, dades))
      : esOk(await window.api.representants.crear(dades))
    if (!correcte) return

    notifications.show({ color: 'green', message: t('representants.desat') })
    onDesat()
  }

  return (
    <form onSubmit={form.onSubmit(desar)}>
      <Stack>
        <TextInput label={t('representants.camps.nom')} {...form.getInputProps('nom')} />
        <TextInput label={t('representants.camps.cognoms')} {...form.getInputProps('cognoms')} />
        <TextInput label={t('representants.camps.nif')} {...form.getInputProps('nif')} />
        <TextInput label={t('representants.camps.telefon')} {...form.getInputProps('telefon')} />
        <TextInput label={t('representants.camps.email')} {...form.getInputProps('email')} />
        <TextInput
          label={t('representants.camps.iban')}
          placeholder="ES00 0000 0000 0000 0000 0000"
          {...form.getInputProps('iban')}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onTancar}>
            {t('comu.cancellar')}
          </Button>
          <Button type="submit">{t('comu.desar')}</Button>
        </Group>
      </Stack>
    </form>
  )
}

export default FormulariRepresentant
