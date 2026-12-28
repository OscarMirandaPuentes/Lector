// Tipos del dominio. Un "item" es cualquier objeto de la colección (hoy libros; luego videojuegos).

export type ItemType = 'book' | 'game';
export type ItemSource = 'google_books' | 'open_library' | 'igdb' | 'manual';
export type ItemCondition = 'new' | 'used';

// Registro tal como se guarda, se exporta y se sincroniza.
// Las fechas son ISO 8601 en UTC. deletedAt distinto de null indica borrado lógico.
export type Item = {
  id: string;
  type: ItemType;
  barcode: string | null;
  title: string;
  subtitle: string | null;
  creators: string[];
  publisher: string | null;
  platform: string | null;
  releaseYear: number | null;
  pageCount: number | null;
  language: string | null;
  description: string | null;
  coverUrl: string | null;
  source: ItemSource;
  sourceId: string | null;
  condition: ItemCondition | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

// Datos para crear un registro nuevo. El id y las fechas los pone el repositorio.
export type NewItemInput = {
  type: ItemType;
  barcode: string | null;
  title: string;
  subtitle?: string | null;
  creators?: string[];
  publisher?: string | null;
  platform?: string | null;
  releaseYear?: number | null;
  pageCount?: number | null;
  language?: string | null;
  description?: string | null;
  coverUrl?: string | null;
  source: ItemSource;
  sourceId?: string | null;
  condition?: ItemCondition | null;
  notes?: string | null;
  // Respuesta original de la API; solo se guarda en la base local, no se exporta.
  rawJson?: string | null;
};

// Campos que el usuario puede editar desde la ficha.
export type ItemPatch = Partial<
  Pick<Item, 'title' | 'subtitle' | 'creators' | 'publisher' | 'releaseYear' | 'coverUrl' | 'condition' | 'notes'>
>;
