// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kategorien {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategorie_beschreibung?: string;
    kategorie_farbe?: LookupValue;
    kategorie_name?: string;
  };
}

export interface Notizen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    notiz_titel?: string;
    notiz_inhalt?: string;
    notiz_kategorie?: string; // applookup -> URL zu 'Kategorien' Record
    notiz_prioritaet?: LookupValue;
    notiz_datum?: string; // Format: YYYY-MM-DD oder ISO String
    notiz_tags?: string;
  };
}

export const APP_IDS = {
  KATEGORIEN: '6a0f32850aa14cc364e278a0',
  NOTIZEN: '6a0f328f86fec47b691f6109',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'kategorien': {
    kategorie_farbe: [{ key: "rot", label: "Rot" }, { key: "blau", label: "Blau" }, { key: "gruen", label: "Grün" }, { key: "gelb", label: "Gelb" }, { key: "orange", label: "Orange" }, { key: "lila", label: "Lila" }, { key: "grau", label: "Grau" }],
  },
  'notizen': {
    notiz_prioritaet: [{ key: "niedrig", label: "Niedrig" }, { key: "mittel", label: "Mittel" }, { key: "hoch", label: "Hoch" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kategorien': {
    'kategorie_beschreibung': 'string/textarea',
    'kategorie_farbe': 'lookup/select',
    'kategorie_name': 'string/text',
  },
  'notizen': {
    'notiz_titel': 'string/text',
    'notiz_inhalt': 'string/textarea',
    'notiz_kategorie': 'applookup/select',
    'notiz_prioritaet': 'lookup/radio',
    'notiz_datum': 'date/date',
    'notiz_tags': 'string/text',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKategorien = StripLookup<Kategorien['fields']>;
export type CreateNotizen = StripLookup<Notizen['fields']>;