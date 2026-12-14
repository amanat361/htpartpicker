/**
 * The product page's spec sheet: every spec of every category, grouped into sections with
 * sentence-case labels and units. Units match docs/catalog-spec.md (inches, pounds, watts, Hz,
 * dB, ohms, nits).
 */
import { SPEAKER_ROLE_LABEL, sentenceLabels } from '@/lib/catalog/categories'
import { SCREEN_MATERIALS, SCREEN_TYPES, SOURCE_KINDS, SUB_ENCLOSURES, type Category } from '@/lib/catalog/types'

/** Title-case enum values ("Fixed Frame") shown in sentence case. */
const SENTENCE_LABEL = sentenceLabels([...SCREEN_MATERIALS, ...SCREEN_TYPES, ...SOURCE_KINDS, ...SUB_ENCLOSURES])

export type SpecFormat =
  | 'int'
  | 'decimal'
  | 'text'
  | 'mono'
  | 'bool'
  | 'list'
  /** throwRatioMin + throwRatioMax: "1.13-1.47:1" */
  | 'throw'
  /** freqLowHz + freqHighHz */
  | 'freqRange'
  /** powerMinW + powerMaxW */
  | 'powerRange'
  /** widthIn x heightIn */
  | 'dims2'
  /** widthIn x heightIn x depthIn */
  | 'dims3'

export type SpecRow = {
  key: string
  label: string
  unit?: string
  format: SpecFormat
  decimals?: number
  hint?: string
  /** Maps raw enum values to display text. */
  labels?: Readonly<Record<string, string>>
  /** How an empty list reads: "None" (no HDR formats) or "Not listed" (finishes unknown). */
  emptyList?: 'none' | 'unlisted'
}

export type SpecSection = { title: string; rows: SpecRow[] }

const AMP_CLASS_LABEL = { AB: 'Class AB', D: 'Class D', G: 'Class G', H: 'Class H' }
const SOLD_AS_LABEL = { single: 'Single speaker', pair: 'Pair' }
const RECEIVER_KIND_LABEL = { AVR: 'AV receiver', Processor: 'Processor (no amplifiers)' }

const WEIGHT: SpecRow = { key: 'weightLbs', label: 'Weight', unit: 'lb', format: 'decimal', decimals: 1 }
const DIMS3: SpecRow = { key: 'widthIn', label: 'Width x height x depth', unit: 'in', format: 'dims3' }

export const SPEC_SECTIONS: Record<Category, SpecSection[]> = {
  tv: [
    {
      title: 'Picture',
      rows: [
        { key: 'sizeIn', label: 'Screen size', unit: 'in', format: 'decimal', decimals: 1 },
        { key: 'panel', label: 'Panel', format: 'text' },
        { key: 'resolution', label: 'Resolution', format: 'text' },
        { key: 'refreshHz', label: 'Native refresh rate', unit: 'Hz', format: 'int' },
        { key: 'peakBrightnessNits', label: 'Peak brightness', unit: 'nits', format: 'int', hint: 'Approximate, 10% window, from reviews.' },
        { key: 'hdr', label: 'HDR formats', format: 'list' },
      ],
    },
    {
      title: 'Connections',
      rows: [
        { key: 'hdmiPorts', label: 'HDMI ports', format: 'int' },
        { key: 'hdmi21Ports', label: 'HDMI 2.1 ports', format: 'int', hint: 'Ports that carry 4K120 and VRR.' },
        { key: 'earc', label: 'eARC', format: 'bool', hint: 'Sends lossless audio from the TV apps to a receiver or soundbar.' },
        { key: 'vrr', label: 'Variable refresh rate', format: 'bool' },
      ],
    },
    {
      title: 'Size and platform',
      rows: [
        { key: 'os', label: 'Smart platform', format: 'text' },
        { key: 'widthIn', label: 'Width x height, no stand', unit: 'in', format: 'dims2' },
        WEIGHT,
      ],
    },
  ],
  projector: [
    {
      title: 'Picture',
      rows: [
        { key: 'nativeResolution', label: 'Resolution', format: 'text' },
        { key: 'pixelShift4K', label: '4K via pixel shift', format: 'bool' },
        { key: 'tech', label: 'Display tech', format: 'text' },
        { key: 'lightSource', label: 'Light source', format: 'text' },
        { key: 'lumens', label: 'Brightness', unit: 'lm', format: 'int', hint: 'Manufacturer ANSI or ISO rating.' },
        { key: 'hdr', label: 'HDR formats', format: 'list' },
        { key: 'refreshHz', label: 'Max refresh rate', unit: 'Hz', format: 'int' },
        { key: 'inputLagMs', label: 'Input lag', unit: 'ms', format: 'decimal', decimals: 1 },
      ],
    },
    {
      title: 'Placement',
      rows: [
        { key: 'throwRatioMin', label: 'Throw ratio', format: 'throw', hint: 'Distance to screen divided by image width.' },
        { key: 'ust', label: 'Ultra short throw', format: 'bool' },
        { key: 'lensShift', label: 'Lens shift', format: 'bool' },
        { key: 'maxImageIn', label: 'Largest image', unit: 'in', format: 'int' },
      ],
    },
    {
      title: 'Connections and build',
      rows: [
        { key: 'hdmiPorts', label: 'HDMI ports', format: 'int' },
        { key: 'hdmi21', label: 'HDMI 2.1', format: 'bool' },
        { key: 'earc', label: 'eARC', format: 'bool' },
        { key: 'smart', label: 'Built-in apps', format: 'bool' },
        { key: 'noiseDb', label: 'Fan noise', unit: 'dB', format: 'decimal', decimals: 1 },
        WEIGHT,
      ],
    },
  ],
  screen: [
    {
      title: 'Picture',
      rows: [
        { key: 'diagonalIn', label: 'Diagonal', unit: 'in', format: 'decimal', decimals: 1 },
        { key: 'aspect', label: 'Aspect ratio', format: 'mono' },
        { key: 'gain', label: 'Gain', format: 'decimal', decimals: 2, hint: 'How much light it reflects back. 1.0 is neutral.' },
        { key: 'material', label: 'Material', format: 'text', labels: SENTENCE_LABEL },
      ],
    },
    {
      title: 'Build',
      rows: [
        { key: 'type', label: 'Type', format: 'text', labels: SENTENCE_LABEL },
        { key: 'acousticallyTransparent', label: 'Acoustically transparent', format: 'bool', hint: 'Speakers can sit behind it.' },
        { key: 'ustCompatible', label: 'Works with UST projectors', format: 'bool' },
        { key: 'widthIn', label: 'Viewable width x height', unit: 'in', format: 'dims2' },
      ],
    },
  ],
  receiver: [
    {
      title: 'Amplification',
      rows: [
        { key: 'kind', label: 'Type', format: 'text', labels: RECEIVER_KIND_LABEL },
        { key: 'amplifiedChannels', label: 'Amplified channels', format: 'int' },
        { key: 'processingChannels', label: 'Processing channels', format: 'int', hint: 'Channels it can decode. 11 covers 7.x.4.' },
        { key: 'wattsPerChannel', label: 'Power per channel', unit: 'W', format: 'int', hint: '8 ohms, 2 channels driven, 20 Hz to 20 kHz where rated.' },
        { key: 'minImpedanceOhms', label: 'Lowest rated impedance', unit: 'Ω', format: 'decimal', decimals: 1 },
        { key: 'subOutputs', label: 'Subwoofer outputs', format: 'int' },
        { key: 'preOuts', label: 'Full pre-outs', format: 'bool', hint: 'Lets you add an external power amplifier.' },
        { key: 'zone2', label: 'Zone 2', format: 'bool' },
      ],
    },
    {
      title: 'Video',
      rows: [
        { key: 'hdmiInputs', label: 'HDMI inputs', format: 'int' },
        { key: 'hdmiOutputs', label: 'HDMI outputs', format: 'int' },
        { key: 'hdmi21Inputs', label: 'HDMI 2.1 inputs', format: 'int', hint: 'Inputs that pass 4K120 and VRR.' },
        { key: 'earc', label: 'eARC', format: 'bool' },
        { key: 'eightK', label: '8K passthrough', format: 'bool' },
      ],
    },
    {
      title: 'Audio',
      rows: [
        { key: 'atmos', label: 'Dolby Atmos', format: 'bool' },
        { key: 'dtsx', label: 'DTS:X', format: 'bool' },
        { key: 'auro3d', label: 'Auro-3D', format: 'bool' },
        { key: 'imaxEnhanced', label: 'IMAX Enhanced', format: 'bool' },
        { key: 'roomCorrection', label: 'Room correction', format: 'text' },
        { key: 'streaming', label: 'Streaming', format: 'list' },
      ],
    },
    { title: 'Size', rows: [DIMS3, WEIGHT] },
  ],
  amplifier: [
    {
      title: 'Power',
      rows: [
        { key: 'channels', label: 'Channels', format: 'int' },
        { key: 'wattsPerChannel8', label: 'Power at 8 ohms', unit: 'W', format: 'int' },
        { key: 'wattsPerChannel4', label: 'Power at 4 ohms', unit: 'W', format: 'int' },
        { key: 'class', label: 'Amplifier class', format: 'text', labels: AMP_CLASS_LABEL },
        { key: 'inputs', label: 'Inputs', format: 'text' },
      ],
    },
    { title: 'Size', rows: [DIMS3, WEIGHT] },
  ],
  speaker: [
    {
      title: 'Design',
      rows: [
        { key: 'role', label: 'Type', format: 'text', labels: SPEAKER_ROLE_LABEL },
        { key: 'soldAs', label: 'Sold as', format: 'text', labels: SOLD_AS_LABEL },
        { key: 'drivers', label: 'Drivers', format: 'text' },
        { key: 'dolbyEnabled', label: 'Upfiring Atmos module', format: 'bool' },
        { key: 'finishes', label: 'Finishes', format: 'list', emptyList: 'unlisted' },
      ],
    },
    {
      title: 'Performance',
      rows: [
        { key: 'impedanceOhms', label: 'Nominal impedance', unit: 'Ω', format: 'decimal', decimals: 1 },
        { key: 'sensitivityDb', label: 'Sensitivity', unit: 'dB', format: 'decimal', decimals: 1, hint: 'Loudness at 2.83 V / 1 m. Higher needs less power.' },
        { key: 'freqLowHz', label: 'Frequency response', format: 'freqRange' },
        { key: 'powerMaxW', label: 'Recommended power', format: 'powerRange' },
      ],
    },
    { title: 'Size, per speaker', rows: [DIMS3, WEIGHT] },
  ],
  subwoofer: [
    {
      title: 'Driver and amplifier',
      rows: [
        { key: 'driverIn', label: 'Driver size', unit: 'in', format: 'decimal', decimals: 1 },
        { key: 'driverCount', label: 'Drivers', format: 'int' },
        { key: 'enclosure', label: 'Enclosure', format: 'text', labels: SENTENCE_LABEL },
        { key: 'ampWattsRms', label: 'Amplifier power', unit: 'W RMS', format: 'int' },
        { key: 'ampWattsPeak', label: 'Peak power', unit: 'W', format: 'int' },
        { key: 'freqLowHz', label: 'Low extension', unit: 'Hz', format: 'int', hint: 'Lowest rated frequency. Lower is deeper.' },
      ],
    },
    {
      title: 'Features',
      rows: [
        { key: 'wireless', label: 'Wireless ready', format: 'bool' },
        { key: 'appControl', label: 'App control', format: 'bool' },
      ],
    },
    { title: 'Size', rows: [DIMS3, WEIGHT] },
  ],
  soundbar: [
    {
      title: 'Sound',
      rows: [
        { key: 'channels', label: 'Channels', format: 'mono' },
        { key: 'atmos', label: 'Dolby Atmos', format: 'bool' },
        { key: 'dtsx', label: 'DTS:X', format: 'bool' },
        { key: 'roomCorrection', label: 'Room correction', format: 'bool' },
        { key: 'subIncluded', label: 'Subwoofer included', format: 'bool' },
        { key: 'rearsIncluded', label: 'Rear speakers included', format: 'bool' },
        { key: 'expandable', label: 'Add a sub or rears later', format: 'bool' },
      ],
    },
    {
      title: 'Connections and size',
      rows: [
        { key: 'hdmiInputs', label: 'HDMI inputs', format: 'int' },
        { key: 'earc', label: 'eARC', format: 'bool' },
        { key: 'widthIn', label: 'Width', unit: 'in', format: 'decimal', decimals: 1 },
      ],
    },
  ],
  source: [
    {
      title: 'Video',
      rows: [
        { key: 'kind', label: 'Type', format: 'text', labels: SENTENCE_LABEL },
        { key: 'maxResolution', label: 'Max resolution', format: 'text' },
        { key: 'maxRefreshHz', label: 'Max refresh rate', unit: 'Hz', format: 'int' },
        { key: 'needsHdmi21', label: 'Outputs 4K120 or VRR', format: 'bool', hint: 'Needs HDMI 2.1 on the display and receiver to get it.' },
        { key: 'hdr', label: 'HDR formats', format: 'list' },
        { key: 'uhdBluray', label: 'Plays 4K Blu-ray', format: 'bool' },
        { key: 'multiRegion', label: 'Region free', format: 'bool' },
      ],
    },
    {
      title: 'Audio and network',
      rows: [
        { key: 'atmos', label: 'Dolby Atmos', format: 'bool' },
        { key: 'dtsx', label: 'DTS:X', format: 'bool' },
        { key: 'ethernet', label: 'Ethernet', format: 'bool' },
        { key: 'os', label: 'Platform', format: 'text' },
      ],
    },
  ],
}
