// API pública de core/events — SOLO SERVIDOR (arrastra Drizzle y los adaptadores).
// Agenda del restaurante: eventos que salen en la web hasta que terminan.
// Desde un componente de cliente, importar de '@/core/events/domain'.
//
// Dependencias entre dominios: core/shared, core/restaurants, core/spaces.
export * from './domain';
export * from './application';
export * from './infrastructure';
