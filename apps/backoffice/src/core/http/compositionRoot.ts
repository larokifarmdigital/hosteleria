// Único lugar donde los puertos se cablean a sus adapters. Se construye una vez
// por proceso (`getContainer`): los adapters no guardan estado de la petición.
import { type Env, getEnv, ConsoleEmailSender, ResendEmailSender } from '@/core/shared';

import {
  DrizzleRestaurantRepository,
  CreateRestaurantUseCase,
  ListRestaurantsUseCase,
  GetRestaurantUseCase,
  PatchRestaurantUseCase,
  DiscardChangesUseCase,
  DeleteRestaurantUseCase
} from '@/core/restaurants';
import {
  DrizzleUserRepository,
  DrizzleTokenGenerator,
  LuciaSessionRepository,
  ScryptPasswordHasher,
  LoginUseCase,
  LogoutUseCase,
  ListUserSessionsUseCase,
  RevokeSessionUseCase,
  RevokeOtherSessionsUseCase,
  RequestPasswordResetUseCase,
  ApplyPasswordChangeUseCase,
  ChangeOwnPasswordUseCase,
  UpdateOwnProfileUseCase
} from '@/core/auth';
import {
  DrizzleLanguageRepository,
  ListLanguagesUseCase,
  CreateLanguageUseCase,
  UpdateLanguageUseCase,
  DeleteLanguageUseCase
} from '@/core/languages';
import {
  DrizzleSpaceRepository,
  ListSpacesUseCase,
  GetSpaceUseCase,
  CreateSpaceUseCase,
  PatchSpaceUseCase,
  DiscardSpaceChangesUseCase,
  DeleteSpaceUseCase
} from '@/core/spaces';
import {
  DrizzleDishRepository,
  DrizzleWineRepository,
  ListDishesUseCase,
  GetDishUseCase,
  CreateDishUseCase,
  UpdateDishUseCase,
  DeleteDishUseCase,
  ListDishCategoriesUseCase,
  CreateDishCategoryUseCase,
  UpdateDishCategoryUseCase,
  DeleteDishCategoryUseCase,
  ListWinesUseCase,
  GetWineUseCase,
  CreateWineUseCase,
  UpdateWineUseCase,
  DeleteWineUseCase,
  ListWineCategoriesUseCase,
  CreateWineCategoryUseCase,
  DeleteWineCategoryUseCase,
  UpdateWineCategoryUseCase,
  DrizzleDailyMenuRepository,
  GetDailyMenuUseCase,
  SaveDailyMenuUseCase
} from '@/core/menu';
import {
  DrizzleLegalPageRepository,
  ListLegalPagesUseCase,
  SaveLegalPageUseCase,
  DeleteLegalPageUseCase
} from '@/core/legal';
import {
  DrizzleMediaRepository,
  R2MediaStorage,
  ListMediaUseCase,
  RequestMediaUploadUseCase,
  ConfirmMediaUploadUseCase,
  UpdateMediaUseCase,
  GetMediaReferencesUseCase,
  GetMediaUrlsUseCase,
  CreateIconWithBackgroundUseCase,
  DeleteMediaUseCase,
  GetStorageUsageUseCase,
  SharpImageOptimizer,
  SuggestAltTextUseCase,
  GeminiAltTextSuggester,
  objectKeysOf
} from '@/core/media';
import {
  FetchRebuildHookCaller,
  GetPendingTasksUseCase,
  GetPublishedSiteUseCase,
  GetDraftSiteUseCase,
  RequestSiteRebuildUseCase,
  GetSiteStatusUseCase,
  PublishSiteUseCase,
  FetchSiteProbe,
  DrizzlePublishedSiteRepository,
  SaveSiteCopyUseCase,
  SiteSourcesLoader,
  GetSiteChangesUseCase,
  stampedBySlug,
  RestorePublishedRowUseCase,
  DiscardSiteChangesUseCase,
  SiteEventsAttacher,
  R2PublishedSiteFiles,
  ReadPublicSiteUseCase,
  RefreshPublicSiteFileUseCase
} from '@/core/site';
import {
  DrizzleEventRepository,
  ListEventsUseCase,
  CreateEventUseCase,
  UpdateEventUseCase,
  DeleteEventUseCase,
  SiteEventsLoader
} from '@/core/events';
import {
  ListUsersUseCase,
  CreateUserUseCase,
  UpdateUserUseCase,
  InviteUserUseCase,
  DeleteUserUseCase
} from '@/core/users';

export type Container = ReturnType<typeof buildContainer>;

let container: Container | null = null;

export function getContainer(): Container {
  return (container ??= buildContainer(getEnv()));
}

export function buildContainer(env: Env) {
  const restaurantsRepo = new DrizzleRestaurantRepository(env);
  const usersRepo = new DrizzleUserRepository(env);
  const languagesRepo = new DrizzleLanguageRepository(env);
  const spacesRepo = new DrizzleSpaceRepository(env);
  const dishesRepo = new DrizzleDishRepository(env);
  const winesRepo = new DrizzleWineRepository(env);
  const mediaRepo = new DrizzleMediaRepository(env);
  const legalPagesRepo = new DrizzleLegalPageRepository(env);
  const eventsRepo = new DrizzleEventRepository(env);
  const sessionsRepo = new LuciaSessionRepository(env);
  const tokenGen = new DrizzleTokenGenerator(env);

  const hasher = new ScryptPasswordHasher();
  const email = env.RESEND_API_KEY
    ? new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM)
    : new ConsoleEmailSender();
  const storage = new R2MediaStorage(env);
  const rebuildHook = new FetchRebuildHookCaller();
  const siteCopiesRepo = new DrizzlePublishedSiteRepository(env);
  const dailyMenusRepo = new DrizzleDailyMenuRepository(env);
  const siteSources = new SiteSourcesLoader(spacesRepo, dishesRepo, winesRepo, legalPagesRepo, mediaRepo, languagesRepo, dailyMenusRepo);
  const siteEvents = new SiteEventsAttacher(
    new SiteEventsLoader(eventsRepo), mediaRepo, env.R2_PUBLIC_URL
  );
  // Lo caro se guarda en memoria mientras no cambie la marca del restaurante (`content_changed_at`,
  // la mueven triggers): cada lectura cuesta una consulta mínima en vez de una docena.
  const contentStamp = (slug: string) => restaurantsRepo.contentStamp(slug);
  // La web publicada lleva eventos, que dejan de salir al terminar: además, caduca al minuto.
  const computeSite = new GetPublishedSiteUseCase(restaurantsRepo, siteCopiesRepo, siteSources, env.R2_PUBLIC_URL, siteEvents);
  // Lo que leen las webs al compilar vive en R2 (`_sites/<slug>.json`): compilar no despierta Neon.
  // Se reescribe junto a cada aviso de rebuild; si falta, se calcula de la BD y se guarda.
  const siteFiles = new R2PublishedSiteFiles(env);
  const getSite = new ReadPublicSiteUseCase(siteFiles, computeSite);
  const refreshSiteFile = new RefreshPublicSiteFileUseCase(restaurantsRepo, spacesRepo, computeSite, siteFiles);
  const saveSiteCopy = new SaveSiteCopyUseCase(restaurantsRepo, siteCopiesRepo, siteSources, env.R2_PUBLIC_URL);

  const patchRestaurant = new PatchRestaurantUseCase(restaurantsRepo, languagesRepo);
  const patchSpace = new PatchSpaceUseCase(spacesRepo, restaurantsRepo);
  const pendingTasks = stampedBySlug(
    new GetPendingTasksUseCase(restaurantsRepo, spacesRepo, dishesRepo, winesRepo, legalPagesRepo, mediaRepo),
    contentStamp
  );
  const discardRestaurant = new DiscardChangesUseCase(restaurantsRepo, languagesRepo);
  const discardSpace = new DiscardSpaceChangesUseCase(spacesRepo);

  return {
    // Expuestos para middlewares que leen directo sin UC (p.ej. `requireRestaurant`).
    repos: {
      restaurantsRepo, usersRepo, sessionsRepo,
      spacesRepo, dishesRepo, winesRepo, mediaRepo, languagesRepo, siteCopiesRepo, eventsRepo
    },
    services: { hasher, storage },
    // previewWebUrl: solo en local, para probar con una web local.
    config: { mediaPublicUrl: env.R2_PUBLIC_URL, previewSecret: env.SESSION_SECRET, previewWebUrl: env.PREVIEW_WEB_URL },

    restaurants: {
      create: new CreateRestaurantUseCase(restaurantsRepo, languagesRepo),
      list: new ListRestaurantsUseCase(restaurantsRepo, usersRepo),
      get: new GetRestaurantUseCase(restaurantsRepo),
      patch: patchRestaurant,
      publishAll: new PublishSiteUseCase(restaurantsRepo, spacesRepo, patchRestaurant, patchSpace, pendingTasks),
      discard: discardRestaurant,
      changes: stampedBySlug(new GetSiteChangesUseCase(restaurantsRepo, siteCopiesRepo, siteSources), contentStamp),
      restoreRow: new RestorePublishedRowUseCase(restaurantsRepo, spacesRepo, siteCopiesRepo, dishesRepo, winesRepo),
      discardAll: new DiscardSiteChangesUseCase(
        restaurantsRepo, spacesRepo, siteCopiesRepo, dishesRepo, winesRepo, legalPagesRepo, discardRestaurant, discardSpace, dailyMenusRepo
      ),
      delete: new DeleteRestaurantUseCase(restaurantsRepo, {
        list: slug => mediaRepo.list({ restaurantSlug: slug }),
        remove: async m => {
          for (const key of objectKeysOf(m)) await storage.delete(key);
          await mediaRepo.deleteById(m.id);
        }
      }),
      pendingTasks
    },

    auth: {
      login: new LoginUseCase(usersRepo, sessionsRepo, hasher),
      logout: new LogoutUseCase(sessionsRepo),
      listSessions: new ListUserSessionsUseCase(sessionsRepo),
      revokeSession: new RevokeSessionUseCase(sessionsRepo),
      revokeOthers: new RevokeOtherSessionsUseCase(sessionsRepo),
      requestPasswordReset: new RequestPasswordResetUseCase(usersRepo, tokenGen, email, env.APP_URL),
      applyPasswordChange: new ApplyPasswordChangeUseCase(usersRepo, sessionsRepo, tokenGen, hasher),
      updateOwnProfile: new UpdateOwnProfileUseCase(usersRepo),
      changeOwnPassword: new ChangeOwnPasswordUseCase(usersRepo, sessionsRepo, hasher)
    },

    users: {
      list: new ListUsersUseCase(usersRepo),
      create: new CreateUserUseCase(usersRepo, restaurantsRepo, hasher, tokenGen, email, env.APP_URL),
      update: new UpdateUserUseCase(usersRepo, restaurantsRepo, hasher, sessionsRepo),
      invite: new InviteUserUseCase(usersRepo, tokenGen, email, env.APP_URL),
      delete: new DeleteUserUseCase(usersRepo)
    },

    languages: {
      list: new ListLanguagesUseCase(languagesRepo),
      create: new CreateLanguageUseCase(languagesRepo),
      update: new UpdateLanguageUseCase(languagesRepo),
      delete: new DeleteLanguageUseCase(languagesRepo)
    },

    spaces: {
      list: new ListSpacesUseCase(spacesRepo),
      get: new GetSpaceUseCase(spacesRepo),
      create: new CreateSpaceUseCase(spacesRepo),
      patch: patchSpace,
      discard: discardSpace,
      delete: new DeleteSpaceUseCase(spacesRepo)
    },

    dishes: {
      list: new ListDishesUseCase(dishesRepo),
      get: new GetDishUseCase(dishesRepo),
      create: new CreateDishUseCase(dishesRepo),
      update: new UpdateDishUseCase(dishesRepo),
      delete: new DeleteDishUseCase(dishesRepo),
      listCategories: new ListDishCategoriesUseCase(dishesRepo),
      createCategory: new CreateDishCategoryUseCase(dishesRepo),
      updateCategory: new UpdateDishCategoryUseCase(dishesRepo),
      deleteCategory: new DeleteDishCategoryUseCase(dishesRepo)
    },

    wines: {
      list: new ListWinesUseCase(winesRepo),
      get: new GetWineUseCase(winesRepo),
      create: new CreateWineUseCase(winesRepo),
      update: new UpdateWineUseCase(winesRepo),
      delete: new DeleteWineUseCase(winesRepo),
      listCategories: new ListWineCategoriesUseCase(winesRepo),
      createCategory: new CreateWineCategoryUseCase(winesRepo),
      updateCategory: new UpdateWineCategoryUseCase(winesRepo),
      deleteCategory: new DeleteWineCategoryUseCase(winesRepo)
    },

    legalPages: {
      list: new ListLegalPagesUseCase(legalPagesRepo, restaurantsRepo),
      save: new SaveLegalPageUseCase(legalPagesRepo, restaurantsRepo),
      delete: new DeleteLegalPageUseCase(legalPagesRepo, restaurantsRepo)
    },

    dailyMenu: {
      get: new GetDailyMenuUseCase(dailyMenusRepo, restaurantsRepo, spacesRepo),
      save: new SaveDailyMenuUseCase(dailyMenusRepo, restaurantsRepo, spacesRepo)
    },
    events: {
      list: new ListEventsUseCase(eventsRepo, restaurantsRepo),
      create: new CreateEventUseCase(eventsRepo, restaurantsRepo, spacesRepo),
      update: new UpdateEventUseCase(eventsRepo, restaurantsRepo, spacesRepo),
      delete: new DeleteEventUseCase(eventsRepo, restaurantsRepo)
    },

    public: {
      getSite,
      // La vista previa pide el borrador en cada página y cada recarga: mientras nada cambie
      // (la marca del restaurante), se sirve el de memoria con una consulta mínima.
      getDraftSite: stampedBySlug(
        new GetDraftSiteUseCase(restaurantsRepo, siteSources, env.R2_PUBLIC_URL, siteEvents),
        contentStamp,
        { maxAgeMs: 60_000 }
      ),
      saveCopy: saveSiteCopy,
      requestRebuild: new RequestSiteRebuildUseCase(restaurantsRepo, spacesRepo, rebuildHook),
      refreshSiteFile,
      siteStatus: new GetSiteStatusUseCase(restaurantsRepo, getSite, new FetchSiteProbe())
    },

    media: {
      list: new ListMediaUseCase(mediaRepo),
      requestUpload: new RequestMediaUploadUseCase(mediaRepo, storage),
      confirmUpload: new ConfirmMediaUploadUseCase(mediaRepo, storage, new SharpImageOptimizer()),
      storageUsage: new GetStorageUsageUseCase(mediaRepo),
      suggestAlt: new SuggestAltTextUseCase(mediaRepo, storage, env.GEMINI_API_KEY ? new GeminiAltTextSuggester(env.GEMINI_API_KEY) : null),
      update: new UpdateMediaUseCase(mediaRepo),
      references: new GetMediaReferencesUseCase(mediaRepo),
      urls: new GetMediaUrlsUseCase(mediaRepo, env.R2_PUBLIC_URL),
      iconWithBackground: new CreateIconWithBackgroundUseCase(mediaRepo, storage),
      delete: new DeleteMediaUseCase(mediaRepo, storage, async id => (await siteCopiesRepo.listMediaIds()).includes(id))
    }
  };
}
