//map2.d.ts - Extended Row Types with Relations Support
import type { PGliteOptions } from './pglite.d.ts';
import type { ConnectionConfiguration } from 'tedious';
import type { D1Database } from '@cloudflare/workers-types';
import type { PoolAttributes } from 'oracledb';

export type ORMColumnType = 'string' | 'bigint' | 'uuid' | 'date' | 'numeric' | 'boolean' | 'json' | 'binary';

type HttpInterceptorManager<T> = {
  use(onFulfilled?: (value: T) => T | Promise<T>, onRejected?: (error: any) => any): string;
  eject(id: string): void;
};

type HttpRequestConfig = {
  baseURL?: string;
  url?: string;
  method?: string;
  headers: Record<string, string>;
  data?: any;
};

type HttpResponse<T = any> = {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  config: HttpRequestConfig;
};

// Base column definition with space-prefixed required properties
export type ORMColumnDefinition = {
  ' type': ORMColumnType;
  ' enum'?: readonly (string | number | boolean | Date)[] | Record<string, string | number | boolean | Date>;
  ' notNull'?: boolean;
  ' notNullExceptInsert'?: boolean;
};

// JSON column definition with custom TypeScript type
export type ORMJsonColumnDefinition<T = any> = {
  ' type': 'json';
  ' tsType': T;
  ' notNull'?: boolean;
  ' notNullExceptInsert'?: boolean;
};

type NormalizeColumn<T> =
  T extends ORMColumnType
  ? { ' type': T; ' enum'?: readonly (string | number | boolean | Date)[] | Record<string, string | number | boolean | Date>; ' notNull'?: boolean; ' notNullExceptInsert'?: boolean }
  : T extends { ' type': ORMColumnType }
  ? { ' notNull'?: boolean; ' notNullExceptInsert'?: boolean } & T
  : T extends { ' type': 'json'; ' tsType': any }
  ? { ' notNull'?: boolean; ' notNullExceptInsert'?: boolean } & T
  : never;

type IsRequired<CT> = CT extends { ' notNull': true } ? true : false;

type IsRequiredInsert<CT> =
  NormalizeColumn<CT>[' notNullExceptInsert'] extends true
  ? false  // If notNullExceptInsert is true, then it's NOT required for insert
  : NormalizeColumn<CT>[' notNull'] extends true
  ? true   // If notNull is true (and notNullExceptInsert is not true), then it IS required for insert
  : false; // Otherwise, it's optional

type ColumnTypeToTS<CT> =
  NormalizeColumn<CT> extends { ' enum': readonly (infer E)[] } ? E :
  NormalizeColumn<CT> extends { ' enum': Record<string, infer E> } ? E :
  NormalizeColumn<CT>[' type'] extends 'numeric' ? number :
  NormalizeColumn<CT>[' type'] extends 'boolean' ? boolean :
  NormalizeColumn<CT>[' type'] extends 'json'
  ? CT extends { ' type': 'json'; ' tsType': infer T } ? T : any :
  NormalizeColumn<CT>[' type'] extends 'date' ? (string | Date) :
  string;

export type RelationType = 'hasMany' | 'hasOne' | 'references';

export type RelationDefinition<Tables extends Record<string, any>> = {
  type: RelationType;
  target: keyof Tables;
};

export type TableDefinition<Tables extends Record<string, any>> = {
  columns: Record<string, ORMColumnDefinition | ORMJsonColumnDefinition>;
  primaryKey: readonly (keyof any)[];
  relations?: Record<string, RelationDefinition<Tables>>;
};

export interface RawFilter {
  sql: string | (() => string);
  parameters?: any[];
}

export interface Filter extends RawFilter {
  and(other: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
  or(other: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
  not(): Filter;
}

type ComparableValue<Val, ColumnType = any> =
  | Val
  | null
  | undefined
  | ColumnFilterType<any, ColumnType>;

type StringOnlyMethods<ColumnType = 'string'> = {
  startsWith(value: ComparableValue<string, ColumnType>): Filter;
  iStartsWith(value: ComparableValue<string, ColumnType>): Filter;
  endsWith(value: ComparableValue<string, ColumnType>): Filter;
  iEndsWith(value: ComparableValue<string, ColumnType>): Filter;
  contains(value: ComparableValue<string, ColumnType>): Filter;
  iContains(value: ComparableValue<string, ColumnType>): Filter;
  iEqual(value: ComparableValue<string, ColumnType>): Filter;
  ieq(value: ComparableValue<string, ColumnType>): Filter;
};

export type ColumnFilterType<Val, ColumnType = any> = {
  equal(value: ComparableValue<Val, ColumnType>): Filter;
  eq(value: ComparableValue<Val, ColumnType>): Filter;
  notEqual(value: ComparableValue<Val, ColumnType>): Filter;
  ne(value: ComparableValue<Val, ColumnType>): Filter;
  lessThan(value: ComparableValue<Val, ColumnType>): Filter;
  lt(value: ComparableValue<Val, ColumnType>): Filter;
  lessThanOrEqual(value: ComparableValue<Val, ColumnType>): Filter;
  le(value: ComparableValue<Val, ColumnType>): Filter;
  greaterThan(value: ComparableValue<Val, ColumnType>): Filter;
  gt(value: ComparableValue<Val, ColumnType>): Filter;
  greaterThanOrEqual(value: ComparableValue<Val, ColumnType>): Filter;
  ge(value: ComparableValue<Val, ColumnType>): Filter;
  in(values: readonly ComparableValue<Val, ColumnType>[]): Filter;
  between(from: ComparableValue<Val, ColumnType>, to: ComparableValue<Val, ColumnType>): Filter;
  notIn(values: readonly ComparableValue<Val, ColumnType>[]): Filter;
} & (ColumnType extends 'string' ? StringOnlyMethods<ColumnType> : {});

export type JsonArray = Array<JsonValue>;
export type JsonObject = { [key: string]: JsonValue };
export type JsonValue = string | number | boolean | null | JsonArray | JsonObject;

export type ColumnRefs<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  [C in keyof M[K]['columns']]: ColumnFilterType<
    ColumnTypeToTS<M[K]['columns'][C]>,
    NormalizeColumn<M[K]['columns'][C]>[' type']
  >;
};

export type RootTableRefs<M extends Record<string, TableDefinition<M>>, Target extends keyof M> =
  ColumnRefs<M, Target> & RelationRefs<M, Target>;

export type AdHocManyDescriptor<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Strategy extends Record<string, any>,
  Root extends keyof M | never = never,
  Current extends keyof M | never = never
> = {
  readonly __rdbAdHocRelation: 'many';
  readonly table: string;
  readonly strategy: Strategy;
  readonly __target?: K;
  readonly __map?: M;
  readonly __root?: Root;
  readonly __current?: Current;
};

export type AdHocOneDescriptor<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Strategy extends Record<string, any>,
  Root extends keyof M | never = never,
  Current extends keyof M | never = never
> = {
  readonly __rdbAdHocRelation: 'one';
  readonly table: string;
  readonly strategy: Strategy;
  readonly __target?: K;
  readonly __map?: M;
  readonly __root?: Root;
  readonly __current?: Current;
};

type AnyAdHocDescriptor<
  M extends Record<string, TableDefinition<M>>,
  Root extends keyof M,
  Current extends keyof M
> = {
  [Target in keyof M]:
    | AdHocManyDescriptor<M, Target, Record<string, any>, Root, Current>
    | AdHocOneDescriptor<M, Target, Record<string, any>, Root, Current>
}[keyof M];

type ValidateAdHocPropertyNames<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Strategy extends Record<string, any>,
  Root extends keyof M = K
> = {
  [P in keyof Strategy]:
    Strategy[P] extends (...args: any[]) => infer Result
      ? Result extends AnyAdHocDescriptor<M, Root, K>
        ? P extends keyof M[K]['columns'] | keyof NonNullable<M[K]['relations']> | ReservedFetchStrategyProps
          ? never
          : Strategy[P]
        : Strategy[P]
      : P extends keyof NonNullable<M[K]['relations']>
        ? M[K]['relations'] extends infer Relations
          ? Relations extends Record<P, RelationDefinition<M>>
            ? Strategy[P] extends Record<string, any>
              ? ValidateAdHocPropertyNames<M, Relations[P]['target'], Strategy[P], Root>
              : Strategy[P]
            : Strategy[P]
          : Strategy[P]
        : Strategy[P];
};

export type RelationTableRefs<M extends Record<string, TableDefinition<M>>, Target extends keyof M> =
  ColumnRefs<M, Target> & RelationRefs<M, Target> & {
    exists(): Filter;
  };

export type HasManyRelationFilter<M extends Record<string, TableDefinition<M>>, Target extends keyof M> = {
  any(predicate: (row: RelationTableRefs<M, Target>) => Filter): Filter;
  all(predicate: (row: RelationTableRefs<M, Target>) => Filter): Filter;
  none(predicate: (row: RelationTableRefs<M, Target>) => Filter): Filter;
  exists(): Filter;
  count(): ColumnFilterType<number, 'numeric'>;
  count(predicate: (row: RelationTableRefs<M, Target>) => Filter): ColumnFilterType<number, 'numeric'>;
};

export type FilterableSingleRelation<M extends Record<string, TableDefinition<M>>, Target extends keyof M> =
  RelationTableRefs<M, Target> & {
    (predicate: (row: RelationTableRefs<M, Target>) => Filter): Filter;
  };

export type RelationRefs<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  M[K] extends { relations: infer R }
  ? {
    [RName in keyof R]: R[RName] extends RelationDefinition<M>
    ? R[RName]['type'] extends 'hasMany'
    ? HasManyRelationFilter<M, R[RName]['target']> & RelationTableRefs<M, R[RName]['target']>
    : R[RName]['type'] extends 'hasOne' | 'references'
    ? FilterableSingleRelation<M, R[RName]['target']>
    : never
    : never;
  }
  : {};

export type OrderBy<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  | `${Extract<keyof M[K]['columns'], string>}`
  | `${Extract<keyof M[K]['columns'], string>} asc`
  | `${Extract<keyof M[K]['columns'], string>} desc`
  | Array<
      | `${Extract<keyof M[K]['columns'], string>}`
      | `${Extract<keyof M[K]['columns'], string>} asc`
      | `${Extract<keyof M[K]['columns'], string>} desc`
    >;

// Reserved property names that should not conflict with relation selectors
type ReservedFetchStrategyProps = 'orderBy' | 'where' | 'forUpdate' | 'skipLocked';

// Base fetch strategy properties (reserved props)
type BaseFetchStrategy<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  orderBy?: OrderBy<M, K>;
  limit?: number;
  offset?: number;
  where?: WhereClause<M, K>;
  forUpdate?: boolean;
  skipLocked?: boolean;
};

export type PrimaryKeyObject<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  M[K]['primaryKey'] extends readonly (infer Keys extends keyof M[K]['columns'])[]
  ? { [PK in Keys]: ColumnTypeToTS<M[K]['columns'][PK]> }
  : never;

// Column selection properties
type ColumnSelection<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  Partial<Record<keyof M[K]['columns'], boolean>>;

// Relation selection properties (excluding reserved names)
type RelationSelection<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Root extends keyof M = K
> =
  M[K] extends { relations: infer R }
  ? {
    [RName in keyof R as RName extends ReservedFetchStrategyProps ? never : RName]?:
    R[RName] extends { target: infer T }
    ? T extends keyof M
    ? true | false | FetchStrategy<M, T, Root>
    : never
    : never;
  }
  : {};

// Helper type to extract only column filter types (not relation objects)
type AllColumnFilterTypes<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  ColumnRefs<M, K>[keyof ColumnRefs<M, K>];

// Helper type to get column filter types from related tables
type RelatedColumnFilterTypes<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  M[K] extends { relations: infer R }
  ? {
    [RName in keyof R]: R[RName] extends { target: infer Target extends keyof M }
    ? ColumnRefs<M, Target>[keyof ColumnRefs<M, Target>]
    : never;
  }[keyof R]
  : never;

// All valid column filter types (direct columns + related table columns)
type ValidColumnFilterTypes<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  AllColumnFilterTypes<M, K> | RelatedColumnFilterTypes<M, K>;

// Column selection refs without filter methods - only for getting values/references
type ColumnSelectionRefs<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  [C in keyof M[K]['columns']]: M[K]['columns'][C];
};


// type ColumnSelectionRefs<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
//   // Required columns (notNull = true)
//   [C in keyof M[K]['columns'] as IsRequired<M[K]['columns'][C]> extends true ? C : never]: ColumnTypeToTS<M[K]['columns'][C]>;
// } & {
//   // Optional columns (nullable)
//   [C in keyof M[K]['columns'] as IsRequired<M[K]['columns'][C]> extends true ? never : C]?: ColumnTypeToTS<M[K]['columns'][C]> | null | undefined;
// };

// Relation selection refs without filter methods - supports deep nesting
// In selectors, all relation types just provide access to the target table structure
// But WITHOUT aggregate functions (only available at root level)
type RelationSelectionRefs<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  M[K] extends { relations: infer R }
  ? {
    [RName in keyof R]: R[RName] extends RelationDefinition<M>
    ? R[RName]['type'] extends 'hasMany' | 'hasOne' | 'references'
    ? SelectionRefsWithoutAggregates<M, R[RName]['target']> // Use version without aggregates
    : never
    : never;
  }
  : {};

// Selection refs without aggregate functions (for use inside aggregate function selectors)
type SelectionRefsWithoutAggregates<M extends Record<string, TableDefinition<M>>, Target extends keyof M> =
  ColumnSelectionRefs<M, Target> & RelationSelectionRefs<M, Target>;

// Base aggregate function type
type BaseAggregateFunction = {
  __aggregateFunction: true;
  __functionType?: 'count' | 'sum' | 'avg' | 'max' | 'min';
};

// Standard aggregate function for count, sum, avg
type AggregateFunction = BaseAggregateFunction & {
  returnType: 'numeric';
  __functionType?: 'count' | 'sum' | 'avg';
};

// Special type for max/min that preserves the column type
type AggregateMinMaxFunction<T> = BaseAggregateFunction & {
  returnType: T;
  __functionType: 'max' | 'min';
};

// Update AggregateFunctions to include the function type and proper return types
type AggregateFunctions<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  count(selector: (row: SelectionRefsWithoutAggregates<M, K>) => AnyColumnDefinition<M, K>): AggregateFunction & { __functionType: 'count' };
  avg(selector: (row: SelectionRefsWithoutAggregates<M, K>) => NumericColumnDefinition<M, K>): AggregateFunction & { __functionType: 'avg' };
  sum(selector: (row: SelectionRefsWithoutAggregates<M, K>) => NumericColumnDefinition<M, K>): AggregateFunction & { __functionType: 'sum' };
  max<T extends AnyColumnDefinition<M, K>>(selector: (row: SelectionRefsWithoutAggregates<M, K>) => T): AggregateMinMaxFunction<T> & { __functionType: 'max' };
  min<T extends AnyColumnDefinition<M, K>>(selector: (row: SelectionRefsWithoutAggregates<M, K>) => T): AggregateMinMaxFunction<T> & { __functionType: 'min' };
};

// NEW ── any column, any table (local or related)
type AnyColumnDefinition<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M
> =
  // columns on the current table
  M[K]['columns'][keyof M[K]['columns']] |
  // columns on related tables
  (M[K] extends { relations: infer R }
    ? {
      [RName in keyof R]: R[RName] extends { target: infer Target extends keyof M }
      ? M[Target]['columns'][keyof M[Target]['columns']]
      : never;
    }[keyof R]
    : never);

// CHANGE from NumericColumnValue to NumericColumnDefinition:
type NumericColumnDefinition<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  // Direct numeric columns
  {
    [C in keyof M[K]['columns']]: NormalizeColumn<M[K]['columns'][C]>[' type'] extends 'numeric'
    ? M[K]['columns'][C]  // Return column definition, not TS type
    : never;
  }[keyof M[K]['columns']] |
  // Numeric columns from related tables
  (M[K] extends { relations: infer R }
    ? {
      [RName in keyof R]: R[RName] extends { target: infer Target extends keyof M }
      ? {
        [C in keyof M[Target]['columns']]: NormalizeColumn<M[Target]['columns'][C]>[' type'] extends 'numeric'
        ? M[Target]['columns'][C]  // Return column definition, not TS type
        : never;
      }[keyof M[Target]['columns']]
      : never;
    }[keyof R]
    : never);

// Root selection refs for custom selectors (no filter methods) - supports deep nesting + aggregates
type RootSelectionRefs<M extends Record<string, TableDefinition<M>>, Target extends keyof M> =
  ColumnSelectionRefs<M, Target> & RelationSelectionRefs<M, Target> & AggregateFunctions<M, Target>;

type CurrentSelectorRefs<M extends Record<string, TableDefinition<M>>, Target extends keyof M> =
  RootSelectionRefs<M, Target> & RootTableRefs<M, Target>;

// Valid return types for custom selectors - now supports deep paths through any relation type
type ValidSelectorReturnTypes<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  // Column definitions from any table
  (M extends Record<string, TableDefinition<M>>
    ? {
      [TableKey in keyof M]: M[TableKey]['columns'][keyof M[TableKey]['columns']]
    }[keyof M]
    : never) |
  // Base aggregate function marker (covers both regular and min/max)
  BaseAggregateFunction;

// ADD helper to convert column definition to TypeScript type:
type ColumnDefinitionToTS<CD> = CD extends ORMColumnDefinition | ORMJsonColumnDefinition
  ? ColumnTypeToTS<CD>
  : never;

// Custom selector functions - allows arbitrary property names with selector functions
// Uses RootSelectionRefs which supports deep nesting without filter methods
type CustomSelectors<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Root extends keyof M = K
> = {
  [key: string]: (row: CurrentSelectorRefs<M, K>, context: AdHocFactoryContext<M, Root, K>) =>
    | ValidSelectorReturnTypes<M, K>
    | AnyAdHocDescriptor<M, Root, K>;
};

// Main FetchStrategy type using union to avoid conflicts
export type FetchStrategy<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Root extends keyof M = K
> =
  BaseFetchStrategy<M, K> &
  (ColumnSelection<M, K> | RelationSelection<M, K, Root> | CustomSelectors<M, K, Root> |
    (ColumnSelection<M, K> & RelationSelection<M, K, Root>) |
    (ColumnSelection<M, K> & CustomSelectors<M, K, Root>) |
    (RelationSelection<M, K, Root> & CustomSelectors<M, K, Root>) |
    (ColumnSelection<M, K> & RelationSelection<M, K, Root> & CustomSelectors<M, K, Root>));

export type AggregateStrategy<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  BaseAggregateStrategy<M, K>
  | CustomAggregateSelectors<M, K>;

type WhereFilter<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  RawFilter | Array<PrimaryKeyObject<M, K>>;

type WhereFunc<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  (row: RootTableRefs<M, K>) => WhereFilter<M, K>;

type WhereClause<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  WhereFilter<M, K> | WhereFunc<M, K> | (() => WhereFilter<M, K>);

type ContextualStrategySelectors<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Root extends keyof M
> = {
  [key: string]: boolean | number | string | object | undefined
    | ((row: CurrentSelectorRefs<M, K>, context: AdHocFactoryContext<M, Root, K>) => unknown);
};

export type AdHocFetchStrategy<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Root extends keyof M
> = Omit<FetchStrategy<M, K, Root>, 'where' | 'forUpdate' | 'skipLocked'>
  & ContextualStrategySelectors<M, K, Root> & {
    where?: WhereClause<M, K>;
    forUpdate?: never;
    skipLocked?: never;
  };

export type AdHocTableFactory<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Root extends keyof M,
  Current extends keyof M
> = {
  many(): AdHocManyDescriptor<M, K, {}, Root, Current>;
  many<const strategy extends AdHocFetchStrategy<M, K, Root>>(
    strategy: strategy & AdHocFetchStrategy<M, K, Root>
  ): AdHocManyDescriptor<M, K, strategy, Root, Current>;

  one(): AdHocOneDescriptor<M, K, {}, Root, Current>;
  one<const strategy extends AdHocFetchStrategy<M, K, Root>>(
    strategy: strategy & AdHocFetchStrategy<M, K, Root>
  ): AdHocOneDescriptor<M, K, strategy, Root, Current>;
};

export type AdHocDb<
  M extends Record<string, TableDefinition<M>>,
  Root extends keyof M,
  Current extends keyof M
> = {
  [K in keyof M]: AdHocTableFactory<M, K, Root, Current>;
};

export type AdHocFactoryContext<
  M extends Record<string, TableDefinition<M>>,
  Root extends keyof M,
  Current extends keyof M
> = {
  db: AdHocDb<M, Root, Current>;
  root: RootTableRefs<M, Root>;
};

type BaseAggregateStrategy<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  limit?: number;
  offset?: number;
  where?: WhereClause<M, K>;
  orderBy?: string | ReadonlyArray<string>;
};

type CustomAggregateSelectors<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  [key: string]: (row: RootSelectionRefs<M, K>) => ValidSelectorReturnTypes<M, K>;
} & {
  where?: WhereClause<M, K>;
} & {
  // Explicitly prevent limit/offset in selectors
  limit?: never;
  offset?: never;
};

type ReservedAggregateStrategyProps = 'where' | 'limit' | 'offset' | 'orderBy';

type AggregateResultKeys<Strategy extends Record<string, unknown>> =
  Exclude<Extract<keyof Strategy, string>, ReservedAggregateStrategyProps>;

type AggregateOrderByEntry<Strategy extends Record<string, unknown>> =
  | AggregateResultKeys<Strategy>
  | `${AggregateResultKeys<Strategy>} asc`
  | `${AggregateResultKeys<Strategy>} desc`;

type AggregateOrderBy<Strategy extends Record<string, unknown>> =
  | AggregateOrderByEntry<Strategy>
  | ReadonlyArray<AggregateOrderByEntry<Strategy>>;

type ValidateAggregateStrategy<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  Strategy extends Record<string, unknown>
> = {
  [P in keyof Strategy]:
    P extends 'where' ? WhereClause<M, K> :
    P extends 'limit' | 'offset' ? number :
    P extends 'orderBy' ? AggregateOrderBy<Strategy> :
    (row: RootSelectionRefs<M, K>) => ValidSelectorReturnTypes<M, K>;
};

type TrueKeys<M extends Record<string, TableDefinition<M>>, K extends keyof M, FS extends Record<string, any>> = {
  [C in keyof M[K]['columns']]: FS extends Record<C, infer B> ? (B extends true ? C : never) : never;
}[keyof M[K]['columns']];

type FalseKeys<M extends Record<string, TableDefinition<M>>, K extends keyof M, FS extends Record<string, any>> = {
  [C in keyof M[K]['columns']]: FS extends Record<C, infer B> ? (B extends false ? C : never) : never;
}[keyof M[K]['columns']];

type SelectedColumns<M extends Record<string, TableDefinition<M>>, K extends keyof M, FS extends Record<string, any>> =
  TrueKeys<M, K, FS> extends never
  ? (FalseKeys<M, K, FS> extends never
    ? keyof M[K]['columns']
    : Exclude<keyof M[K]['columns'], FalseKeys<M, K, FS>>)
  : TrueKeys<M, K, FS>;

type RequiredColumnKeys<M extends Record<string, TableDefinition<M>>, K extends keyof M, FS extends Record<string, any>> = {
  [C in SelectedColumns<M, K, FS>]: IsRequired<M[K]['columns'][C]> extends true ? C : never;
}[SelectedColumns<M, K, FS>];

type OptionalColumnKeys<M extends Record<string, TableDefinition<M>>, K extends keyof M, FS extends Record<string, any>> =
  Exclude<SelectedColumns<M, K, FS>, RequiredColumnKeys<M, K, FS>>;

type IsActualColumnReference<T, M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  T extends ColumnTypeToTS<infer CT>
  ? CT extends ORMColumnDefinition | ORMJsonColumnDefinition
  ? true
  : false
  : false;

type IsFromColumnSelectionRefs<M extends Record<string, TableDefinition<M>>, K extends keyof M, T = any> =
  T extends ColumnSelectionRefs<M, K>[keyof ColumnSelectionRefs<M, K>] ? true :
  T extends (M[K] extends { relations: infer R }
    ? {
      [RName in keyof R]: R[RName] extends { target: infer Target extends keyof M }
      ? ColumnSelectionRefs<M, Target>[keyof ColumnSelectionRefs<M, Target>]
      : never;
    }[keyof R]
    : never) ? true :
  T extends number ? true : // Allow aggregate function return type (number)
  false;

type InferSelectorReturnType<T, M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  IsFromColumnSelectionRefs<M, K, T> extends true ? T : never;

type IsAggregateFunction<T> = T extends BaseAggregateFunction ? true : false;

type IsRequiredAggregate<T> = T extends BaseAggregateFunction & { __functionType: infer FType }
  ? FType extends 'count' | 'sum' | 'avg' ? true : false
  : false;

type IsMinMaxAggregate<T> = T extends AggregateMinMaxFunction<any> & { __functionType: infer FType }
  ? FType extends 'max' | 'min' ? true : false
  : false;

type ExtractMinMaxColumnType<T> = T extends AggregateMinMaxFunction<infer ColType>
  ? ColumnDefinitionToTS<ColType>
  : never;

// Updated CustomSelectorProperties with conditional nullability
type CustomSelectorProperties<M extends Record<string, TableDefinition<M>>, K extends keyof M, FS extends Record<string, any>> = {
  // Required properties (count, sum, avg) - no question mark, no null/undefined
  [P in keyof FS as
    P extends keyof M[K]['columns'] ? never :
    P extends ReservedFetchStrategyProps ? never :
    P extends (M[K] extends { relations: infer R } ? keyof R : never) ? never :
    FS[P] extends (...args: any[]) => infer ReturnType ?
      ReturnType extends AnyAdHocDescriptor<M, any, any>
        ? never
        : IsRequiredAggregate<ReturnType> extends true
          ? P  // Required aggregates
          : never
      : never
  ]: FS[P] extends (...args: any[]) => infer ReturnType
      ? number  // Required aggregate functions (count, sum, avg) return required number
      : never;
} & {
  // Optional properties (max, min, plain columns) - with question mark AND null/undefined
  [P in keyof FS as
    P extends keyof M[K]['columns'] ? never :
    P extends ReservedFetchStrategyProps ? never :
    P extends (M[K] extends { relations: infer R } ? keyof R : never) ? never :
    FS[P] extends (...args: any[]) => infer ReturnType ?
      ReturnType extends AnyAdHocDescriptor<M, any, any>
        ? never
        : IsRequiredAggregate<ReturnType> extends true
          ? never  // Required aggregates are not optional
          : P  // Everything else is optional
      : never
  ]?: FS[P] extends (...args: any[]) => infer ReturnType
        ? IsMinMaxAggregate<ReturnType> extends true
          ? ExtractMinMaxColumnType<ReturnType> | null | undefined
          : IsAggregateFunction<ReturnType> extends true
            ? number | null | undefined
            : ReturnType extends ORMColumnDefinition | ORMJsonColumnDefinition
              ? ColumnDefinitionToTS<ReturnType> | null | undefined
              : never
        : never;
};

type AdHocSelectorProperties<
  M extends Record<string, TableDefinition<M>>,
  FS extends Record<string, any>
> = {
  [P in keyof FS as FS[P] extends (...args: any[]) => AdHocManyDescriptor<M, keyof M, Record<string, any>, any, any> ? P : never]:
    FS[P] extends (...args: any[]) => AdHocManyDescriptor<M, infer Target extends keyof M, infer Strategy extends Record<string, any>, any, any>
      ? Array<DeepExpand<Selection<M, Target, Strategy>>>
      : never;
} & {
  [P in keyof FS as FS[P] extends (...args: any[]) => AdHocOneDescriptor<M, keyof M, Record<string, any>, any, any> ? P : never]:
    FS[P] extends (...args: any[]) => AdHocOneDescriptor<M, infer Target extends keyof M, infer Strategy extends Record<string, any>, any, any>
      ? DeepExpand<Selection<M, Target, Strategy>> | null
      : never;
};

export type Selection<
  M extends Record<string, TableDefinition<M>>,
  K extends keyof M,
  FS extends Record<string, any>
> = {
  [C in RequiredColumnKeys<M, K, FS>]: ColumnTypeToTS<M[K]['columns'][C]>;
} & {
    [C in OptionalColumnKeys<M, K, FS>]?: ColumnTypeToTS<M[K]['columns'][C]> | null | undefined;
  } & (
    M[K] extends { relations: infer R }
    ? {
      [RName in keyof R & keyof FS as
      R[RName] extends { type: 'hasMany' } ? RName : never
      ]:
      R[RName] extends { target: infer Target extends keyof M }
      ? FS[RName] extends true
      ? Array<DeepExpand<Selection<M, Target, {}>>>
      : FS[RName] extends Record<string, any>
      ? Array<DeepExpand<Selection<M, Target, FS[RName]>>>
      : never
      : never;
    } & {
      [RName in keyof R & keyof FS as
      R[RName] extends { type: 'hasOne' | 'references' } ? RName : never
      ]?:
      R[RName] extends { target: infer Target extends keyof M }
      ? FS[RName] extends true
      ? DeepExpand<Selection<M, Target, {}>> | null
      : FS[RName] extends Record<string, any>
      ? DeepExpand<Selection<M, Target, FS[RName]>> | null
      : never
      : never;
    }
    : {}
  ) & CustomSelectorProperties<M, K, FS> & AdHocSelectorProperties<M, FS>;

export type PrimaryKeyArgs<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  M[K]['primaryKey'] extends readonly [infer A extends keyof M[K]['columns']]
  ? [key1: ColumnTypeToTS<M[K]['columns'][A]>]
  : M[K]['primaryKey'] extends readonly [infer A extends keyof M[K]['columns'], infer B extends keyof M[K]['columns']]
  ? [key1: ColumnTypeToTS<M[K]['columns'][A]>, key2: ColumnTypeToTS<M[K]['columns'][B]>]
  : M[K]['primaryKey'] extends readonly [infer A extends keyof M[K]['columns'], infer B extends keyof M[K]['columns'], infer C extends keyof M[K]['columns']]
  ? [key1: ColumnTypeToTS<M[K]['columns'][A]>, key2: ColumnTypeToTS<M[K]['columns'][B]>, key3: ColumnTypeToTS<M[K]['columns'][C]>]
  : M[K]['primaryKey'] extends readonly [infer A extends keyof M[K]['columns'], infer B extends keyof M[K]['columns'], infer C extends keyof M[K]['columns'], infer D extends keyof M[K]['columns']]
  ? [key1: ColumnTypeToTS<M[K]['columns'][A]>, key2: ColumnTypeToTS<M[K]['columns'][B]>, key3: ColumnTypeToTS<M[K]['columns'][C]>, key4: ColumnTypeToTS<M[K]['columns'][D]>]
  : M[K]['primaryKey'] extends readonly [infer A extends keyof M[K]['columns'], infer B extends keyof M[K]['columns'], infer C extends keyof M[K]['columns'], infer D extends keyof M[K]['columns'], infer E extends keyof M[K]['columns']]
  ? [key1: ColumnTypeToTS<M[K]['columns'][A]>, key2: ColumnTypeToTS<M[K]['columns'][B]>, key3: ColumnTypeToTS<M[K]['columns'][C]>, key4: ColumnTypeToTS<M[K]['columns'][D]>, key5: ColumnTypeToTS<M[K]['columns'][E]>]
  : M[K]['primaryKey'] extends readonly [infer A extends keyof M[K]['columns'], infer B extends keyof M[K]['columns'], infer C extends keyof M[K]['columns'], infer D extends keyof M[K]['columns'], infer E extends keyof M[K]['columns'], infer F extends keyof M[K]['columns']]
  ? [key1: ColumnTypeToTS<M[K]['columns'][A]>, key2: ColumnTypeToTS<M[K]['columns'][B]>, key3: ColumnTypeToTS<M[K]['columns'][C]>, key4: ColumnTypeToTS<M[K]['columns'][D]>, key5: ColumnTypeToTS<M[K]['columns'][E]>, key6: ColumnTypeToTS<M[K]['columns'][F]>]
  : never;

// Helper type to get primary key columns that are required (notNull)
type RequiredPrimaryKeyColumns<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  [PK in M[K]['primaryKey'][number]]: PK extends keyof M[K]['columns']
    ? IsRequired<M[K]['columns'][PK]> extends true
      ? PK
      : never
    : never;
}[M[K]['primaryKey'][number]];

// Helper type to get primary key columns that are optional (nullable)
type OptionalPrimaryKeyColumns<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  [PK in M[K]['primaryKey'][number]]: PK extends keyof M[K]['columns']
    ? IsRequired<M[K]['columns'][PK]> extends true
      ? never
      : PK
    : never;
}[M[K]['primaryKey'][number]];

// Type for insert operations - requires notNull columns but allows notNullExceptInsert to be optional
type InsertRow<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  // Required columns (notNull but not notNullExceptInsert)
  [C in keyof M[K]['columns'] as IsRequiredInsert<M[K]['columns'][C]> extends true ? C : never]: ColumnTypeToTS<M[K]['columns'][C]>;
} & {
  // Optional columns (nullable, or notNullExceptInsert)
  [C in keyof M[K]['columns'] as IsRequiredInsert<M[K]['columns'][C]> extends true ? never : C]?: ColumnTypeToTS<M[K]['columns'][C]> | null | undefined;
};

// Type for updateChanges and replace operations
type UpdateChangesRow<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  // Required primary key columns
  [C in RequiredPrimaryKeyColumns<M, K>]: ColumnTypeToTS<M[K]['columns'][C]>;
} & {
  // Optional primary key columns
  [C in OptionalPrimaryKeyColumns<M, K>]?: ColumnTypeToTS<M[K]['columns'][C]> | null | undefined;
} & {
  // All other columns are optional
  [C in Exclude<keyof M[K]['columns'], M[K]['primaryKey'][number]>]?: IsRequired<M[K]['columns'][C]> extends true
    ? ColumnTypeToTS<M[K]['columns'][C]>
    : ColumnTypeToTS<M[K]['columns'][C]> | null | undefined;
};

// NEW: Extended row types with relations support

// Type for relation rows used in insert/update payloads.
type RelationRow<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  // Required columns for insert payloads.
  [C in keyof M[K]['columns'] as IsRequiredInsert<M[K]['columns'][C]> extends true ? C : never]: ColumnTypeToTS<M[K]['columns'][C]>;
} & {
  // Optional columns (all others)
  [C in keyof M[K]['columns'] as IsRequiredInsert<M[K]['columns'][C]> extends true ? never : C]?: ColumnTypeToTS<M[K]['columns'][C]> | null | undefined;
};

// Helper type to create relation data for insert/update operations
type RelationData<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  M[K] extends { relations: infer R }
  ? {
    [RName in keyof R]?: R[RName] extends RelationDefinition<M>
    ? R[RName]['type'] extends 'hasMany'
    ? R[RName]['target'] extends keyof M
    ? Array<RelationRowWithRelations<M, R[RName]['target']>>
    : never
    : R[RName]['type'] extends 'hasOne' | 'references'
    ? R[RName]['target'] extends keyof M
    ? RelationRowWithRelations<M, R[RName]['target']> | null
    : never
    : never
    : never;
  }
  : {};

// Relation row type with nested relations support
type RelationRowWithRelations<M extends Record<string, TableDefinition<M>>, K extends keyof M> = 
  RelationRow<M, K> & RelationData<M, K>;

// Extended insert row type with optional relations
type InsertRowWithRelations<M extends Record<string, TableDefinition<M>>, K extends keyof M> = 
  InsertRow<M, K> & RelationData<M, K>;

// Extended update/replace row type with optional relations
type UpdateChangesRowWithRelations<M extends Record<string, TableDefinition<M>>, K extends keyof M> = 
  UpdateChangesRow<M, K> & RelationData<M, K>;

// Extended type for bulk update operations with optional relations
type UpdateRowWithRelations<M extends Record<string, TableDefinition<M>>, K extends keyof M> = 
  Partial<{
    [C in keyof M[K]['columns']]: IsRequired<M[K]['columns'][C]> extends true
    ? ColumnTypeToTS<M[K]['columns'][C]>
    : ColumnTypeToTS<M[K]['columns'][C]> | null | undefined;
  }> & RelationData<M, K>;

// REFACTORED: Separate Active Record Methods for Individual Rows vs Arrays

// Active record methods for individual rows
type ActiveRecordMethods<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  saveChanges(): Promise<void>;
  saveChanges(concurrency: ConcurrencyConfig<M>[K]): Promise<void>;
  acceptChanges(): void;
  clearChanges(): void;
  refresh(): Promise<void>;
  refresh<strategy extends FetchStrategy<M, K>>(strategy: strategy): Promise<DeepExpand<Selection<M, K, strategy>> & ActiveRecordMethods<M, K>>;
  delete(): Promise<void>;
  delete<strategy extends FetchStrategy<M, K>>(strategy: strategy): Promise<void>;
};

// Active record methods for arrays of rows
type ArrayActiveRecordMethods<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  saveChanges(): Promise<void>;
  saveChanges(concurrency: ConcurrencyConfig<M>[K]): Promise<void>;
  acceptChanges(): void;
  clearChanges(): void;
  refresh(): Promise<void>;
  refresh<strategy extends FetchStrategy<M, K>>(strategy: strategy): Promise<Array<DeepExpand<Selection<M, K, strategy>>>>;
  delete(): Promise<void>;
  delete<strategy extends FetchStrategy<M, K>>(strategy: strategy): Promise<void>;
};

// Helper type to add individual active record methods to selection results
type WithActiveRecord<T, M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  T & ActiveRecordMethods<M, K>;

// Helper type to add array active record methods to arrays without adding them to individual items
type WithArrayActiveRecord<T extends Array<any>, M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  T & ArrayActiveRecordMethods<M, K>;

// Separate CustomSelectorProperties for aggregate (allows column name overlap)
type AggregateCustomSelectorProperties<M extends Record<string, TableDefinition<M>>, K extends keyof M, FS extends Record<string, any>> = {
  // Required properties (count, sum, avg) - no question mark, no null/undefined
  [P in keyof FS as
    P extends ReservedAggregateStrategyProps ? never :
    P extends (M[K] extends { relations: infer R } ? keyof R : never) ? never :
    FS[P] extends (row: any) => any ?
      (FS[P] extends (row: RootSelectionRefs<M, K>) => infer ReturnType
        ? IsRequiredAggregate<ReturnType> extends true
          ? P  // Required aggregates
          : never
        : never)
      : never
  ]: FS[P] extends (row: RootSelectionRefs<M, K>) => infer ReturnType
      ? number  // Required aggregate functions (count, sum, avg) return required number
      : never;
} & {
  // Optional properties (max, min, plain columns) - with question mark AND null/undefined
  [P in keyof FS as
    P extends ReservedAggregateStrategyProps ? never :
    P extends (M[K] extends { relations: infer R } ? keyof R : never) ? never :
    FS[P] extends (row: any) => any ?
      (FS[P] extends (row: RootSelectionRefs<M, K>) => infer ReturnType
        ? IsRequiredAggregate<ReturnType> extends true
          ? never  // Required aggregates are not optional
          : P  // Everything else is optional
        : never)
      : never
  ]?: FS[P] extends (row: RootSelectionRefs<M, K>) => infer ReturnType
        ? IsMinMaxAggregate<ReturnType> extends true
          ? ExtractMinMaxColumnType<ReturnType> | null | undefined
          : IsAggregateFunction<ReturnType> extends true
            ? number | null | undefined
            : ReturnType extends ORMColumnDefinition | ORMJsonColumnDefinition
              ? ColumnDefinitionToTS<ReturnType> | null | undefined
              : never
        : never;
};

/** Complete row synchronization: column selections and ordering are ignored. */
export type SyncStrategy<M extends Record<string, TableDefinition<M>>, K extends keyof M> =
  ColumnSelection<M, K> & {
    orderBy?: OrderBy<M, K>;
    where?: never;
    limit?: never;
    offset?: never;
  } & (M[K] extends { relations: infer R } ? {
    [Name in keyof R]?: R[Name] extends { target: infer Target extends keyof M }
      ? boolean | SyncStrategy<M, Target> : never;
  } : {});

export interface SyncRowResult {
  applied: number;
  tables: string[];
  deferred?: 'pending-writes';
  scope?: SyncRowScope;
  /** A preceding push may have reconciled rows outside the selected graph. */
  changed?: boolean;
}

export type SyncTableClient<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  syncById(...args: [...PrimaryKeyArgs<M, K>, strategy?: SyncStrategy<M, K>]): Promise<SyncRowResult>;
};

export type TableClient<M extends Record<string, TableDefinition<M>>, K extends keyof M> = {
  // Array methods - return arrays with array-level active record methods, but individual items are plain
  getMany: {
    <const strategy extends FetchStrategy<M, K>>(
      strategy?: strategy & ValidateAdHocPropertyNames<M, K, strategy>
    ): Promise<WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, strategy>>>, M, K>>;
    /** Fetch plain data without change tracking or active record methods. */
    plain<const strategy extends FetchStrategy<M, K>>(
      strategy?: strategy & ValidateAdHocPropertyNames<M, K, strategy>
    ): Promise<Array<DeepExpand<Selection<M, K, strategy>>>>;
  };

  // Aggregate methods - return plain objects (no active record methods)
  aggregate<const strategy extends Record<string, unknown>>(
    strategy: BaseAggregateStrategy<M, K> & strategy & ValidateAggregateStrategy<M, K, strategy>
  ): Promise<Array<DeepExpand<AggregateCustomSelectorProperties<M, K, strategy>>>>;
  distinct<const strategy extends Record<string, unknown>>(
    strategy: BaseAggregateStrategy<M, K> & strategy & ValidateAggregateStrategy<M, K, strategy>
  ): Promise<Array<DeepExpand<AggregateCustomSelectorProperties<M, K, strategy>>>>;

  // Single item methods - return individual objects with individual active record methods
  getOne: {
    <strategy extends FetchStrategy<M, K>>(
      strategy?: strategy & ValidateAdHocPropertyNames<M, K, strategy>
    ): Promise<WithActiveRecord<DeepExpand<Selection<M, K, strategy>>, M, K> | undefined>;
    /** Fetch plain data, or undefined when no row matches. */
    plain<const strategy extends FetchStrategy<M, K>>(
      strategy?: strategy & ValidateAdHocPropertyNames<M, K, strategy>
    ): Promise<DeepExpand<Selection<M, K, strategy>> | undefined>;
  };

  getById: {
    <strategy extends FetchStrategy<M, K>>(
      ...args: [...PrimaryKeyArgs<M, K>, strategy: strategy]
    ): Promise<WithActiveRecord<DeepExpand<Selection<M, K, strategy>>, M, K> | undefined>;
    (...args: [...PrimaryKeyArgs<M, K>]): Promise<WithActiveRecord<DeepExpand<Selection<M, K, {}>>, M, K> | undefined>;
    /** Fetch plain data by primary key, or undefined when not found. */
    plain<const strategy extends FetchStrategy<M, K>>(
      ...args: [...PrimaryKeyArgs<M, K>, strategy: strategy & ValidateAdHocPropertyNames<M, K, strategy>]
    ): Promise<DeepExpand<Selection<M, K, strategy>> | undefined>;
    plain(...args: [...PrimaryKeyArgs<M, K>]): Promise<DeepExpand<Selection<M, K, {}>> | undefined>;
  };

  // UPDATED: Bulk update methods with relations support
  update(
    row: UpdateRowWithRelations<M, K>,
    opts: { where: WhereClause<M, K> }
  ): Promise<void>;

  update<strategy extends FetchStrategy<M, K>>(
    row: UpdateRowWithRelations<M, K>,
    opts: { where: WhereClause<M, K> },
    strategy: strategy
  ): Promise<WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, strategy>>>, M, K>>;

  // Count and delete methods (no active record methods needed)
  count(filter?: RawFilter | Array<PrimaryKeyObject<M, K>>,): Promise<number>;
  delete(filter?: RawFilter | Array<PrimaryKeyObject<M, K>>,): Promise<void>;
  deleteCascade(filter?: RawFilter | Array<PrimaryKeyObject<M, K>>,): Promise<void>;

  // UPDATED: Replace methods with relations support
  replace(
    row: Array<UpdateChangesRowWithRelations<M, K>>
  ): Promise<void>;

  replace<strategy extends FetchStrategy<M, K>>(
    row: UpdateChangesRowWithRelations<M, K>,
    strategy: strategy
  ): Promise<WithActiveRecord<DeepExpand<Selection<M, K, strategy>>, M, K>>;

  replace<strategy extends FetchStrategy<M, K>>(
    rows: Array<UpdateChangesRowWithRelations<M, K>>,
    strategy: strategy
  ): Promise<WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, strategy>>>, M, K>>;

  // UPDATED: UpdateChanges methods with relations support
  updateChanges(
    row: UpdateChangesRowWithRelations<M, K>,
    originalRow: UpdateChangesRowWithRelations<M, K>
  ): Promise<WithActiveRecord<DeepExpand<Selection<M, K, {}>>, M, K>>;

  updateChanges(
    rows: Array<UpdateChangesRowWithRelations<M, K>>,
    originalRows: Array<UpdateChangesRowWithRelations<M, K>>
  ): Promise<WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, {}>>>, M, K>>;

  updateChanges<strategy extends FetchStrategy<M, K>>(
    row: UpdateChangesRowWithRelations<M, K>,
    originalRow: UpdateChangesRowWithRelations<M, K>,
    strategy: strategy
  ): Promise<WithActiveRecord<DeepExpand<Selection<M, K, strategy>>, M, K>>;

  updateChanges<strategy extends FetchStrategy<M, K>>(
    rows: Array<UpdateChangesRowWithRelations<M, K>>,
    originalRows: Array<UpdateChangesRowWithRelations<M, K>>,
    strategy: strategy
  ): Promise<WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, strategy>>>, M, K>>;

  // UPDATED: Insert methods with relations support - no active record methods for insertAndForget, appropriate methods for others
  insertAndForget(
    row: InsertRowWithRelations<M, K>
  ): Promise<void>;

  insertAndForget(
    rows: Array<InsertRowWithRelations<M, K>>
  ): Promise<void>;

  insert(
    row: InsertRowWithRelations<M, K>
  ): Promise<WithActiveRecord<DeepExpand<Selection<M, K, {}>>, M, K>>;

  insert(
    rows: Array<InsertRowWithRelations<M, K>>
  ): Promise<WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, {}>>>, M, K>>;

  insert<strategy extends FetchStrategy<M, K>>(
    row: InsertRowWithRelations<M, K>,
    strategy: strategy
  ): Promise<WithActiveRecord<DeepExpand<Selection<M, K, strategy>>, M, K>>;

  insert<strategy extends FetchStrategy<M, K>>(
    rows: Array<InsertRowWithRelations<M, K>>,
    strategy: strategy
  ): Promise<WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, strategy>>>, M, K>>;

  // UPDATED: Proxify methods with relations support
  proxify(
    row: UpdateChangesRowWithRelations<M, K>
  ): WithActiveRecord<DeepExpand<Selection<M, K, {}>>, M, K>;

  proxify(
    rows: Array<UpdateChangesRowWithRelations<M, K>>
  ): WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, {}>>>, M, K>;

  proxify<strategy extends FetchStrategy<M, K>>(
    row: UpdateChangesRowWithRelations<M, K>,
    strategy: strategy
  ): WithActiveRecord<DeepExpand<Selection<M, K, strategy>>, M, K>;

  proxify<strategy extends FetchStrategy<M, K>>(
    rows: Array<UpdateChangesRowWithRelations<M, K>>,
    strategy: strategy
  ): WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, strategy>>>, M, K>;

  // Patch method
  patch<strategy extends FetchStrategy<M, K>>(
    patches: JsonPatch,
    strategy: strategy,
    concurrency?: ConcurrencyConfig<M>[K]
  ): Promise<void>;

  // TypeScript type helpers
  tsType(): DeepExpand<Selection<M, K, {}>>;

  tsType<strategy extends FetchStrategy<M, K>>(
    strategy: strategy
  ): DeepExpand<Selection<M, K, strategy>>;

  rowType(): WithActiveRecord<DeepExpand<Selection<M, K, {}>>, M, K>;

  rowType<strategy extends FetchStrategy<M, K>>(
    strategy: strategy
  ): WithActiveRecord<DeepExpand<Selection<M, K, strategy>>, M, K>;

  rowsType(): WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, {}>>>, M, K>;

  rowsType<strategy extends FetchStrategy<M, K>>(
    strategy: strategy
  ): WithArrayActiveRecord<Array<DeepExpand<Selection<M, K, strategy>>>, M, K>;
};

// Rest of the type definitions remain the same...

export type ConcurrencyStrategy = 'optimistic' | 'overwrite' | 'skipOnConflict';

export interface ColumnConcurrency {
  readonly?: boolean;
  concurrency?: ConcurrencyStrategy;
}

export type ConcurrencyConfig<M extends Record<string, TableDefinition<M>>> = {
  [K in keyof M]?: ColumnConcurrency & {
    [C in keyof M[K]['columns']]?: {
      concurrency: ConcurrencyStrategy;
    };
  } & (
    M[K] extends { relations: infer R }
    ? {
      [RName in keyof R]?: ConcurrencyConfig<M>[R[RName] extends { target: infer T extends keyof M } ? T : never];
    }
    : {}
  );
};

export type DbOptions<
  M extends Record<string, TableDefinition<M>>,
  Commands extends AnyCommandMap = AnyCommandMap
> =
  ConcurrencyConfig<M>
  & ColumnConcurrency & {
    db?: Pool | ((connectors: Connectors) => Pool | Promise<Pool>);
    syncClient?: SyncClient<M>;
    commands?: Commands;
    commandHandlers?: ServerCommandHandlers<M, Commands>;
  };

export type DbConcurrency<M extends Record<string, TableDefinition<M>>> =
  ConcurrencyConfig<M>
  & ColumnConcurrency;

type JsonPatch = Array<{
  op: 'add' | 'remove' | 'replace' | 'copy' | 'move' | 'test';
  path: string;
  value?: any;
  from?: string;
}>;

interface WithInterceptors {
  request: HttpInterceptorManager<HttpRequestConfig>;
  response: HttpInterceptorManager<HttpResponse>;
}

type SyncRequestConfig = HttpRequestConfig & {
  timeout?: number;
  credentials?: RequestCredentials;
};

interface SyncInterceptors {
  request: HttpInterceptorManager<SyncRequestConfig>;
  response: HttpInterceptorManager<HttpResponse>;
}

interface Connectors {
  http(url: string): HttpPool;
  d1(database: D1Database): Pool;
  postgres(connectionString: string, options?: PoolOptions<any>): Pool;
  pglite(config?: PGliteOptions | string | undefined, options?: PoolOptions<any>): Pool;
  sqlite(connectionString: string, options?: PoolOptions<any>): Pool;
  sqliteOPFS(connectionString: string, options?: SqliteOPFSPoolOptions<any>): Pool;
  sap(connectionString: string, options?: PoolOptions<any>): Pool;
  mssql(connectionConfig: ConnectionConfiguration, options?: PoolOptions<any>): Pool;
  mssql(connectionString: string, options?: PoolOptions<any>): Pool;
  mysql(connectionString: string, options?: PoolOptions<any>): Pool;
  mariadb(connectionString: string, options?: PoolOptions<any>): Pool;
  oracle(config: PoolAttributes, options?: PoolOptions<any>): Pool;
}

type DbConnectable<
  M extends Record<string, TableDefinition<M>>,
  Commands extends AnyCommandMap = {}
> = {
  http(url: string): HttpDBClient<M, Commands>;
  d1(database: D1Database): DBClient<M, Commands>;
  postgres(connectionString: string, options?: PoolOptions<M>): DBClient<M, Commands>;
  pglite(config?: PGliteOptions | string | undefined, options?: PoolOptions<M>): DBClient<M, Commands>;
  sqlite(connectionString: string, options?: PoolOptions<M>): DBClient<M, Commands>;
  sqliteOPFS(connectionString: string, options?: SqliteOPFSPoolOptions<M>): DBClient<M, Commands, true>;
  sap(connectionString: string, options?: PoolOptions<M>): DBClient<M, Commands>;
  mssql(connectionConfig: ConnectionConfiguration, options?: PoolOptions<M>): DBClient<M, Commands>;
  mssql(connectionString: string, options?: PoolOptions<M>): DBClient<M, Commands>;
  mssqlNative(connectionString: string, options?: PoolOptions<M>): DBClient<M, Commands>;
  mysql(connectionString: string, options?: PoolOptions<M>): DBClient<M, Commands>;
  mariadb(connectionString: string, options?: PoolOptions<M>): DBClient<M, Commands>;
  oracle(config: PoolAttributes, options?: PoolOptions<M>): DBClient<M, Commands>;
};

export interface Pool {
  end(): Promise<void>;
}

declare const httpPoolBrand: unique symbol;
export interface HttpPool extends Pool {
  readonly [httpPoolBrand]: true;
}

/** A local transaction. Locks are held until commit or rollback. */
export type TransactionClient<
  M extends Record<string, TableDefinition<M>>,
  Commands extends AnyCommandMap = {}
> = DBClient<M, Commands> & {
  /** SQLite reserves write access to the entire main database using a mapped table. */
  advisoryLock(key: string): Promise<void>;
};

export type HttpDBClient<
  M extends Record<string, TableDefinition<M>>,
  Commands extends AnyCommandMap = {}
> = Omit<DBClient<M, Commands>, 'transaction'> & {
  (config?: DbOptions<M, Commands>): HttpDBClient<M, Commands>;
};

export interface SyncEndpointConfig {
  url: string;
  timeoutMs?: number;
}

type SyncTableName<M extends Record<string, any>> = Extract<keyof M, string>;

type AnyCommandMap = Record<string, (...args: any[]) => any>;

type CommandArgs<F> =
  F extends (...args: any[]) => any
    ? Parameters<F> extends [any, infer A, ...any[]] ? A :
      Parameters<F> extends [infer A, ...any[]] ? A :
      JsonValue
    :
  JsonValue;

type ClientCommands<C> = {
  [K in keyof C]: (args: CommandArgs<C[K]>) => Promise<void>;
};

type ServerCommandHandlers<
  M extends Record<string, TableDefinition<M>>,
  C extends AnyCommandMap
> = {
  [K in keyof C]: SyncCommandHandler<M, CommandArgs<C[K]>>;
};

type AnyServerCommandHandlers<M extends Record<string, TableDefinition<M>>> =
  Record<string, SyncCommandHandler<M, any>>;

type CommandApi<C> = keyof C extends never
  ? { commands?: ClientCommands<C> }
  : { commands: ClientCommands<C> };

export type SyncCommandHandler<
  M extends Record<string, TableDefinition<M>> = any,
  Args extends JsonValue = JsonValue
> = (
  db: DBClient<M>,
  args: Args,
  meta?: { name: string; mutation: unknown }
) => JsonValue | void | Promise<JsonValue | void>;

export interface SyncPullConfig<M extends Record<string, any> = any> extends SyncEndpointConfig {
  tables?: SyncTableName<M>[];
  patchOptions?: {
    concurrency?: ConcurrencyStrategy;
  };
  apply?: {
    /** Enables server-order pull apply in transactions of at most this many journal rows. */
    maxRowsPerTransaction?: number;
    /** Delay between apply transactions. Defaults to 0. */
    yieldMs?: number;
    /** Manual PRAGMA foreign_key_check schedule for chunked apply. Defaults to 'final'. */
    foreignKeyCheck?: 'final' | 'chunk' | 'none' | boolean;
  };
  /** Max keys requested from the sync endpoint per staged key page. Defaults to maxRowsPerBatch * maxConcurrentRowRequests. */
  maxKeysPerBatch?: number;
  /** Max key items sent in each staged row request. */
  maxRowsPerBatch?: number;
  /** Max active staged row requests across the whole pull. */
  maxConcurrentRowRequests?: number;
  maxJournalRowsPerInsert?: number;
}

export interface SyncPullOverrideConfig<M extends Record<string, any> = any> extends Omit<SyncPullConfig<M>, 'url'> {
  url?: string;
}

export interface SyncPushConfig extends SyncEndpointConfig {
  maxMutationsPerBatch?: number;
}

export interface SyncPushOverrideConfig extends Omit<SyncPushConfig, 'url'> {
  url?: string;
}

export interface SyncConfig<M extends Record<string, any> = any> extends Partial<SyncEndpointConfig> {
  tables?: SyncTableName<M>[];
  initialReadyMaxAgeMs?: number;
  /** Runs sync orchestration in an Orange ORM managed worker. Defaults to true; set false to keep sync on the calling context. */
  worker?: boolean | {
    url?: string | URL;
    requestTimeoutMs?: number;
    /** Foreground shutdown grace period. Defaults to 10000 ms. */
    closeTimeoutMs?: number;
    /** Managed worker transport probes: defaults to 15s intervals and 30s reply deadlines. */
    healthCheck?: false | { intervalMs?: number; timeoutMs?: number };
    /** Host visibility for health/shutdown deadlines, independent of OPFS suspension. */
    visibility?: { isVisible(): boolean; subscribe(listener: (visible: boolean) => void): () => void };
    createWorker?: () => Worker | MessagePort;
  };
  pull?: string | SyncPullOverrideConfig<M>;
  push?: string | SyncPushOverrideConfig;
  auto?: boolean | {
    enabled?: boolean;
    intervalMs?: number;
  };
}

export interface SyncOptions {
  timeoutMs?: number;
}

export interface SyncResetLocalOptions<M extends Record<string, any> = any> {
  tables?: SyncTableName<M>[];
}

export interface SyncResetLocalResult<M extends Record<string, any> = any> {
  reset: true;
  tables: SyncTableName<M>[];
  droppedTables: string[];
  schema?: unknown;
  checksum?: string;
  scope?: string;
  sql?: string[];
}

export type SyncLocalSchemaResult<M extends Record<string, any> = any> = {
  skipped: true;
} | {
  skipped: false;
  tables: SyncTableName<M>[];
  schema?: unknown;
  checksum?: string;
  scope?: string;
  sql?: string[];
};

export interface SyncErrorEvent {
  method: 'sync';
  error: Error;
}

export interface SyncRowScope {
  kind: 'row';
  table: string;
  pk: Array<string | number | boolean>;
  tables: string[];
}

export interface SyncEvent {
  method: 'sync';
  result?: any;
  /** Whether this sync changed the visible local replica. Omitted when unknown. */
  changed?: boolean;
  /** Present only when local changes are confined to a root and its owned graph.
   * Absent for general sync, shared references, reparenting, or preceding pushes.
   * Applications must still account for their own reverse/shared dependencies. */
  scope?: SyncRowScope;
}

export interface SyncWorkerHealthEvent {
  phase: 'checking' | 'responsive' | 'unresponsive';
  requestId: number;
  reason?: 'startup' | 'periodic' | 'resume';
}

export interface SyncProgressEvent {
  phase: string;
  atMs: number;
  bootstrapMode?: 'data-first';
  replicaReady?: boolean;
  queueDepth?: number;
  activeRole?: 'a' | 'b';
  stagingRole?: 'a' | 'b';
  sourceRole?: 'a' | 'b';
  targetRole?: 'a' | 'b';
  swapped?: boolean;
  requestId?: number;
  requestPhase?: string;
  itemCount?: number;
  returnedItems?: number;
  elapsedMs?: number;
  failed?: boolean;
  deltaId?: string;
  processedItems?: number;
  tableProcessedItems?: number;
  totalItems?: number;
  table?: string;
  tableIndex?: number;
  batchNo?: number;
  batchCount?: number;
  keyCount?: number;
  rowCount?: number;
  rowsElapsedMs?: number;
  journalInsertMs?: number;
  dataApplyMs?: number;
  stableBaseMs?: number;
  bulkStableBaseMs?: number;
  sessionUpdateMs?: number;
  transactionMs?: number;
  transactionFinalizeMs?: number;
  deltaPersistMs?: number;
  deltaFinalizeMs?: number;
  deferredStableBase?: boolean;
  skipped?: string;
  lastSuccessfulSyncAtMs?: number;
  nextSyncAtMs?: number;
}

export interface SyncTransactionContext<
  C extends Record<string, unknown> = Record<string, unknown>,
  M = Record<string, unknown>
> {
  context: C & { operation?: string };
  memory: M;
}

export type SyncOperationErrorKind = 'conflict' | 'auth' | 'network' | 'server' | 'unknown';

export interface SyncOperationError {
  kind: SyncOperationErrorKind;
  message: string;
  status?: number;
}

export type SyncOperationEvent<
  C extends Record<string, unknown> = Record<string, unknown>,
  M = unknown
> =
  | {
      ok: true;
      operation: string;
      mutationId: string;
      context: C;
      memory?: M;
      result: unknown;
      retryable: false;
    }
  | {
      ok: false;
      operation: string;
      mutationId: string;
      context: C;
      memory?: M;
      retryable: boolean;
      error: SyncOperationError;
    };

export interface SyncInitialReadyEvent<M extends Record<string, TableDefinition<M>> = any> {
  /** Tables included in a regular SQLiteOPFS sync readiness event. */
  tables?: SyncTableName<M>[];
  /** Server change cursor represented by the readiness event. */
  since?: number;
  updatedAtMs: number;
  source: string;
  /** Present for the SQLiteOPFS dual-replica implementation. */
  role?: 'a' | 'b';
  activeRole?: 'a' | 'b';
  stagingRole?: 'a' | 'b';
  replicaState?: 'ready' | 'replica-pending';
  generation?: number;
  clientId?: string;
  lastSuccessfulSyncAtMs?: number | null;
}

export interface SyncSchemaRecoveryState {
  /** Monotonic within this open database. State is not persisted across reopen. */
  revision: number;
  recovering: boolean;
  blocked: boolean;
  resetCount: number;
  discarded: number;
  error?: unknown;
}

export interface SyncClient<M extends Record<string, TableDefinition<M>> = any> {
  sync(options?: SyncOptions): Promise<{ applied?: number; [key: string]: unknown }>;
  ensureLocalSchema(options?: SyncOptions): Promise<SyncLocalSchemaResult<M>>;
  resetLocal(options?: SyncResetLocalOptions<M>): Promise<SyncResetLocalResult<M>>;
  /** Drain the old outbox before resetting the schema. Errors retain unresolved writes.
   * HTTP 409 discards only the rejected atomic mutation when discardConflicts is true.
   * Failure blocks sync/start/row sync until an explicit recovery or reset succeeds.
   * Set synchronize to include the first download in the recovery fence.
   * A completed schema reset is not repeated within this open database; retry resumes download.
   * Recovery stops automatic scheduling; call start() after success to resume it.
   * Explicit resetLocal remains destructive; use this method for schema upgrades. */
  recoverLocalSchema(options?: SyncOptions & { discardConflicts?: boolean; synchronize?: boolean }): Promise<SyncResetLocalResult<M> & { sent: number; discarded: number }>;
  getSchemaRecoveryState(): Promise<SyncSchemaRecoveryState>;
  start(): Promise<void>;
  /** Cancel and drain sync work. Keeps listeners and persisted outbox; start() resumes. */
  stop(): Promise<void>;
  /** Permanently dispose sync resources. Prefer db.close() to also close storage. */
  close(): Promise<void>;
  isRunning(): Promise<boolean>;
  interceptors: SyncInterceptors;
  on(event: 'sync', listener: (payload: SyncEvent) => void): () => void;
  on(event: 'worker-health', listener: (payload: SyncWorkerHealthEvent) => void): () => void;
  on<Context extends Record<string, unknown> = Record<string, unknown>, Memory = unknown>(
    event: 'operation' | `operation:${string}`,
    listener: (payload: SyncOperationEvent<Context, Memory>) => void
  ): () => void;
  on(event: 'initial-ready', listener: (payload: SyncInitialReadyEvent<M>) => void): () => void;
  on(event: 'sync-progress', listener: (payload: SyncProgressEvent) => void): () => void;
  /** Replays current state asynchronously, then reports changes, including while stopped. */
  on(event: 'schema-recovery', listener: (payload: SyncSchemaRecoveryState) => void): () => void;
  on(event: 'error' | 'sync-error', listener: (payload: SyncErrorEvent) => void): () => void;
  off(event: 'sync', listener: (payload: SyncEvent) => void): void;
  off(event: 'worker-health', listener: (payload: SyncWorkerHealthEvent) => void): void;
  off<Context extends Record<string, unknown> = Record<string, unknown>, Memory = unknown>(
    event: 'operation' | `operation:${string}`,
    listener: (payload: SyncOperationEvent<Context, Memory>) => void
  ): void;
  off(event: 'initial-ready', listener: (payload: SyncInitialReadyEvent<M>) => void): void;
  off(event: 'sync-progress', listener: (payload: SyncProgressEvent) => void): void;
  off(event: 'schema-recovery', listener: (payload: SyncSchemaRecoveryState) => void): void;
  off(event: 'error' | 'sync-error', listener: (payload: SyncErrorEvent) => void): void;
  once(event: 'sync', listener: (payload: SyncEvent) => void): () => void;
  once(event: 'worker-health', listener: (payload: SyncWorkerHealthEvent) => void): () => void;
  once<Context extends Record<string, unknown> = Record<string, unknown>, Memory = unknown>(
    event: 'operation' | `operation:${string}`,
    listener: (payload: SyncOperationEvent<Context, Memory>) => void
  ): () => void;
  once(event: 'initial-ready', listener: (payload: SyncInitialReadyEvent<M>) => void): () => void;
  once(event: 'sync-progress', listener: (payload: SyncProgressEvent) => void): () => void;
  once(event: 'schema-recovery', listener: (payload: SyncSchemaRecoveryState) => void): () => void;
  once(event: 'error' | 'sync-error', listener: (payload: SyncErrorEvent) => void): () => void;
  waitForInitialSync(): Promise<void>;
}

export interface PoolOptions<M extends Record<string, any> = any> {
  /** Native SQLite only: use sqlite('capacitor:name', { capacitorSQLite, sync }). */
  capacitorSQLite?: import('./sqliteNative/plugin').NativeSQLitePlugin;
  sync?: string | SyncConfig<M>;

  size?: number;
}

export interface SqliteOPFSPoolOptions<M extends Record<string, any> = any> extends PoolOptions<M> {
  sync?: string | SyncConfig<M>;
  vfs?: 'opfs-sahpool' | 'opfs-wl';
  opfsSahPool?: OpfsSahPoolOptions;
  /** Opt-in background suspension. Omitted/false preserves existing behavior. Requires opfs-sahpool. */
  lifecycle?: {
    suspendWhenHidden?: boolean;
    /** Optional host/native visibility source; defaults to document.visibilityState. */
    visibility?: {
      isVisible(): boolean;
      subscribe(listener: (visible: boolean) => void): () => void;
    };
  };
  busyTimeoutMs?: number;
  opfsAccessTimeoutMs?: number;
}

export interface OpfsSahPoolOptions {
  name?: string;
  directory?: string;
  initialCapacity?: number;
  clearOnInit?: boolean;
  verbosity?: number;
  forceReinitIfPreviouslyFailed?: boolean;
}

export type DBClient<
  M extends Record<string, TableDefinition<M>>,
  Commands extends AnyCommandMap = {},
  Sync extends boolean = false
> = {
  [TableName in keyof M]: RootTableRefs<M, TableName> & TableClient<M, TableName>
    & (Sync extends true ? SyncTableClient<M, TableName> : {});
} & CommandApi<Commands> & {
  close(): Promise<void>;
  filter: Filter;
  and(f: Filter | RawFilter[], ...filters: RawFilter[]): Filter;
  or(f: Filter | RawFilter[], ...filters: RawFilter[]): Filter;
  not(): Filter;
  reactive(cb: <T extends object>(value: T) => object): void;
  /**
   * Register a user-defined SQLite function on the connection.
   */
  function(name: string, fn: (...args: any[]) => unknown): Promise<unknown> | void;
  query(filter: RawFilter | string): Promise<unknown[]>;
  query<T>(filter: RawFilter | string): Promise<T[]>;
  syncCommand<Args extends JsonValue = JsonValue>(name: string, args?: Args): Promise<void>;
  defineCommands<const C extends AnyCommandMap>(
    contract: C,
    handlers: ServerCommandHandlers<M, C>
  ): ServerCommandHandlers<M, C>;
  defineCommands<const H extends AnyServerCommandHandlers<M>>(handlers: H): H;
  createPatch(original: any[], modified: any[]): JsonPatch;
  createPatch(original: any, modified: any): JsonPatch;
  <O extends DbOptions<M, Commands>>(config: O): O extends { db: HttpPool | ((...args: any[]) => HttpPool | Promise<HttpPool>) } ? HttpDBClient<M, Commands> : DBClient<M, Commands, Sync>;
  (
    config?: DbOptions<M, Commands>
  ): DBClient<M, Commands, Sync>;
  transaction<TR = unknown>(
    fn: (db: TransactionClient<M, Commands>, ctx: SyncTransactionContext) => Promise<TR> | TR
  ): Promise<TR>;
  express(): import('express').RequestHandler;
  express(config: ExpressConfig<M>): import('express').RequestHandler;
  hono(): HonoHandler;
  hono(config: HonoConfig<M>): HonoHandler;
  readonly metaData: DbConcurrency<M>;

  interceptors: WithInterceptors;
} & WithInterceptors & DbConnectable<M, Commands>
  & (Sync extends true ? { syncClient: SyncClient<M>; } : {});

type HonoRequest = {
  method: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  json(): Promise<unknown>;
}

type HonoResponse = {
  status(code: number): HonoResponse;
  setHeader(name: string, value: string): HonoResponse;
  json(value: unknown): unknown;
  send(value: unknown): unknown;
}

type HonoRawRequest = {
  method: string;
  url: string;
  header(name: string): string | undefined;
  json(): Promise<unknown>;
  raw: {
    headers: Iterable<[string, string]>;
  };
}

type HonoContextLike = {
  req: HonoRawRequest;
}

type HonoHandler = (context: HonoContextLike) => unknown | Promise<unknown>;

type ExpressConfig<M extends Record<string, TableDefinition<M>>> = {
  [TableName in keyof M]?: ExpressTableConfig<M>;
} & {
  db?: Pool | ((connectors: Connectors) => Pool | Promise<Pool>);
  commands?: AnyServerCommandHandlers<M>;
  hooks?: ExpressHooks<M>;
  /** Sync is enabled by default and uses the same exposed tables as Express. */
  sync?: boolean | SyncServerConfig<M>;
}

type HonoConfig<M extends Record<string, TableDefinition<M>>> = {
  [TableName in keyof M]?: HonoTableConfig<M>;
} & {
  db?: Pool | ((connectors: Connectors) => Pool | Promise<Pool>);
  commands?: AnyServerCommandHandlers<M>;
  commandHandlers?: AnyServerCommandHandlers<M>;
  hooks?: HonoHooks<M>;
  /** Sync is enabled by default and uses the same exposed tables as Hono. */
  sync?: boolean | SyncServerConfig<M>;
}

type ExpressTableConfig<M extends Record<string, TableDefinition<M>>> = {
  baseFilter?: RawFilter | ((db: DBClient<M>, req: import('express').Request, res: import('express').Response) => RawFilter);
}

type HonoTableConfig<M extends Record<string, TableDefinition<M>>> = {
  baseFilter?: RawFilter | ((db: DBClient<M>, req: HonoRequest, res: HonoResponse) => RawFilter);
}

type ExpressTransactionHooks<M extends Record<string, TableDefinition<M>>> = {
  beforeBegin?: (db: DBClient<M>, req: import('express').Request, res: import('express').Response) => void | Promise<void>;
  afterBegin?: (db: DBClient<M>, req: import('express').Request, res: import('express').Response) => void | Promise<void>;
  beforeCommit?: (db: DBClient<M>, req: import('express').Request, res: import('express').Response) => void | Promise<void>;
  afterCommit?: (db: DBClient<M>, req: import('express').Request, res: import('express').Response) => void | Promise<void>;
  afterRollback?: (db: DBClient<M>, req: import('express').Request, res: import('express').Response, error?: unknown) => void | Promise<void>;
}

type HonoTransactionHooks<M extends Record<string, TableDefinition<M>>> = {
  beforeBegin?: (db: DBClient<M>, req: HonoRequest, res: HonoResponse) => void | Promise<void>;
  afterBegin?: (db: DBClient<M>, req: HonoRequest, res: HonoResponse) => void | Promise<void>;
  beforeCommit?: (db: DBClient<M>, req: HonoRequest, res: HonoResponse) => void | Promise<void>;
  afterCommit?: (db: DBClient<M>, req: HonoRequest, res: HonoResponse) => void | Promise<void>;
  afterRollback?: (db: DBClient<M>, req: HonoRequest, res: HonoResponse, error?: unknown) => void | Promise<void>;
}

type ExpressHooks<M extends Record<string, TableDefinition<M>>> = ExpressTransactionHooks<M> & {
  transaction?: ExpressTransactionHooks<M>;
}

type SyncServerConfig<M extends Record<string, TableDefinition<M>>> = {
  enabled?: boolean;
  changeTable?: string;
  appliedMutationsTable?: string;
  commands?: AnyServerCommandHandlers<M>;
  queue?: {
    concurrency?: number;
    maxPending?: number;
  };
  limits?: {
    maxKeysPerBatch?: number;
    maxRowsPerBatch?: number;
    maxMutationsPerBatch?: number;
    maxChangeWindow?: number;
  };
}

type HonoHooks<M extends Record<string, TableDefinition<M>>> = HonoTransactionHooks<M> & {
  transaction?: HonoTransactionHooks<M>;
}

export type DeepExpand<T> =
  T extends Date ? T :
  T extends Array<infer U> ? Array<DeepExpand<U>> :
  T extends object ? { [K in keyof T]: DeepExpand<T[K]> } :
  T;

export function db<M extends Record<string, TableDefinition<M>>>(): DBClient<M>;
