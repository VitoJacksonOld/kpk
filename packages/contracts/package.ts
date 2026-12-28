import { parse, object } from './input.ts'
import { validContent, type Content } from './content.ts'
import { validSchedule, validThresholds, type EventTime } from '../game-domain/emissions.ts'
export type Info = {
  id: string
  contentRevision?: number
  edition: number
  field?: Content & {
    version: 1
    training: boolean
    armyKits: string[]
    authority?: string
    stock?: string[]
    schedule?: EventTime[]
    thresholds?: number[]
  }
  title: string
  mapCode: string
  audioCode: string
  decoys: string[]
  wrong: string
  brief: string
  steps: string[]
  mapTitle: string
  audioTitle: string
  mapText: string
  audioText: string
  hint: string
  question: string
  answer: string
  choices: string[]
  correct: number
  result: string
  mapBytes: number
}
export const signatureBytes = 64
export const magic = 'MARS01'
const lengthOffset = signatureBytes + magic.length
export const headerOffset = lengthOffset + 4
export const minBytes = 80
export const maxBytes = 64 * 1024 * 1024
export const invalid = 'Пакет пошкоджено або версія несумісна.'

// Both the publisher and reader pass the complete envelope, including 64 signature bytes.
export function decode(bytes: ArrayBuffer) {
  const fail = () => {
    throw Error(invalid)
  }
  if (bytes.byteLength < minBytes || bytes.byteLength > maxBytes) fail()
  const text = new TextDecoder()
  if (text.decode(new Uint8Array(bytes, signatureBytes, magic.length)) !== magic) fail()
  const length = new DataView(bytes).getUint32(lengthOffset)
  if (length > 65536 || length + headerOffset >= bytes.byteLength) fail()
  const candidate = parse(text.decode(new Uint8Array(bytes, headerOffset, length)))
  if (!object(candidate)) throw Error(invalid)
  // Validate the full header below before returning any values to consumers.
  const info = candidate as Info
  const { id, edition, mapBytes, steps, choices, correct, decoys, mapCode, audioCode } = info
  function checkHeader() {
    const strings = [
      id,
      info.title,
      info.brief,
      info.wrong,
      info.mapTitle,
      info.audioTitle,
      info.mapText,
      info.audioText,
      info.hint,
      info.question,
      info.answer,
      info.result
    ]
    if (
      strings.some((v) => typeof v !== 'string' || !v.trim()) ||
      (info.contentRevision !== undefined &&
        (!Number.isSafeInteger(info.contentRevision) || info.contentRevision < 0)) ||
      !/^([A-Z0-9]{2,12})$/.test(id) ||
      id === 'P1' ||
      ![1, 2].includes(edition) ||
      (edition === 1 && info.field !== undefined)
    )
      fail()
  }
  checkHeader()
  function checkField() {
    if (edition === 2) {
      const field = info.field
      const invalidStock = (field: NonNullable<Info['field']>) =>
        (field.stock !== undefined &&
          (!Array.isArray(field.stock) ||
            field.stock.some(
              (v) =>
                typeof v !== 'string' ||
                !/^((MED50|MED75|SCI|ANTI|VODKA|ANABIO):|SUIT:(JACK|STALK|MIL|SCI|EXO)-)[A-Z0-9-]{1,48}(:[A-Z0-9-]{1,64})?$/.test(
                  v
                )
            ) ||
            new Set(field.stock).size !== field.stock.length)) ||
        !Array.isArray(field.armyKits) ||
        field.armyKits.some((k) => typeof k !== 'string' || !/^[A-Z0-9-]{1,48}$/.test(k)) ||
        new Set(field.armyKits).size !== field.armyKits.length
      if (
        field?.version !== 1 ||
        !validContent(field) ||
        (field.service && (!field.authority || field.training)) ||
        (field.authority !== undefined &&
          (typeof field.authority !== 'string' || !/^[\w-]{43}$/.test(field.authority))) ||
        (field.schedule !== undefined && !validSchedule(field.schedule)) ||
        (field.thresholds !== undefined && !validThresholds(field.thresholds)) ||
        typeof field.training !== 'boolean' ||
        invalidStock(field)
      )
        fail()
    }
  }
  checkField()
  function checkChallenge() {
    if (
      ![steps, choices, decoys].every(Array.isArray) ||
      steps.length !== 3 ||
      choices.length < 2 ||
      !Number.isInteger(correct) ||
      !choices[correct] ||
      [...steps, ...choices].some((v) => typeof v !== 'string' || !v.trim())
    )
      fail()
    const codes = [mapCode, audioCode, ...decoys]
    if (
      new Set(codes).size !== codes.length ||
      codes.some((v) => typeof v !== 'string' || !/^[A-Z0-9]+$/.test(v))
    )
      fail()
  }
  checkChallenge()
  if (
    !Number.isSafeInteger(mapBytes) ||
    mapBytes < 8 ||
    headerOffset + length + mapBytes + 3 >= bytes.byteLength
  )
    fail()
  const view = new DataView(bytes),
    audio = headerOffset + length + mapBytes
  if (
    view.getUint32(headerOffset + length) !== 0x89504e47 ||
    !(view.getUint32(audio) >>> 8 === 0x494433 || (view.getUint16(audio) & 0xffe0) === 0xffe0)
  )
    fail()
  return { info: { ...info, answer: info.answer.trim() }, mapStart: headerOffset + length, audioStart: audio }
}
