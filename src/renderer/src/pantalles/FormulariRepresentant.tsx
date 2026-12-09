import { Button, Group, Select, Stack, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useTranslation } from 'react-i18next'
import { emailValid, esTractament, ibanValid } from '../../../shared/dadesPersona'
import { buitANull } from '../utils/formulari'
import { esOk } from '../utils/resultat'
import { TRACTAMENTS } from '../../../shared/tipus'
import type { Representant, RepresentantDades } from '../../../shared/tipus'

interface Props {
  representant: Representant | null // null = nou representant
  onTancar: () => void
  onDesat: () => void
}

// Contingut de la finestra d'alta i edició d'un representant.
function FormulariRepresentant({ representant, onTancar, onDesat }: Props): React.JSX.Element {
  const { t } = useTranslation()

  // Tractament opcional (En / Na; Don / Doña); el desplegable es pot netejar.
  const opcionsTractament = TRACTAMENTS.map((v) => ({
    value: v,
    label: t(`comu.tractaments.${v}`)
  }))

  const form = useForm({
    initialValues: {
      tractament: (representant?.tractament ?? null) as string | null, // el desplegable treballa amb text
      nom: representant?.nom ?? '',
      cognoms: representant?.cognoms ?? '',
      nif: representant?.nif ?? '',
      telefon: representant?.telefon ?? '',
      email: representant?.email ?? '',
      iban: representant?.iban ?? '',
      domicili: representant?.domicili ?? '',
      municipi: representant?.municipi ?? ''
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
      tractament: esTractament(valors.tractament) ? valors.tractament : null,
      nom: buitANull(valors.nom),
      cognoms: buitANull(valors.cognoms),
      nif: buitANull(valors.nif),
      telefon: buitANull(valors.telefon),
      email: buitANull(valors.email),
      iban: buitANull(valors.iban),
      domicili: buitANull(valors.domicili),
      municipi: buitANull(valors.municipi)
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
        <Select
          clearable
          data={opcionsTractament}
          placeholder={t('comu.senseTractament')}
          label={t('representants.camps.tractament')}
          {...form.getInputProps('tractament')}
        />
        <TextInput label={t('representants.camps.nom')} {...form.getInputProps('nom')} />
        <TextInput label={t('representants.camps.cognoms')} {...form.getInputProps('cognoms')} />
        <TextInput label={t('representants.camps.nif')} {...form.getInputProps('nif')} />
        <TextInput label={t('representants.camps.domicili')} {...form.getInputProps('domicili')} />
        <TextInput label={t('representants.camps.municipi')} {...form.getInputProps('municipi')} />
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
