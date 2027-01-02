export const ExceptionStatusKeys = {
  BadRequest: 'errors.bad_request',
  Unauthorized: 'errors.unauthorized',
  Forbidden: 'errors.forbidden',
  NotFound: 'errors.not_found',
  Conflict: 'errors.conflict',
  PayloadTooLarge: 'errors.payload_too_large',
  UnsupportedMediaType: 'errors.unsupported_media_type',
  TooManyRequests: 'errors.too_many_requests',
  InternalServerError: 'errors.internal_server_error',
  ServiceUnavailable: 'errors.service_unavailable',
} as const;

export const CommonExceptionKeys = {
  EndpointNotFound: 'errors.common.endpoint_not_found',
  CrossOrigin: 'errors.common.cross_origin',
  InvalidJson: 'errors.common.invalid_json',
  InvalidValue: 'errors.common.invalid_value',
  UnknownProperty: 'errors.common.unknown_property',
} as const;

export const IdentityExceptionKeys = {
  GuestsOff: 'errors.identity.guests_off',
  TooManyGuests: 'errors.identity.too_many_guests',
  TooManySignUps: 'errors.identity.too_many_sign_ups',
  TooManySignIns: 'errors.identity.too_many_sign_ins',
  InvalidUsername: 'errors.identity.invalid_username',
  ReservedUsername: 'errors.identity.reserved_username',
  UsernameTaken: 'errors.identity.username_taken',
  InvalidPassword: 'errors.identity.invalid_password',
  SamePassword: 'errors.identity.same_password',
  WrongPassword: 'errors.identity.wrong_password',
  WrongCredentials: 'errors.identity.wrong_credentials',
  InvalidResetLink: 'errors.identity.invalid_reset_link',
  Restricted: 'errors.identity.restricted',
} as const;

export const ChannelExceptionKeys = {
  NotFound: 'errors.channels.not_found',
  InvalidName: 'errors.channels.invalid_name',
  NameTaken: 'errors.channels.name_taken',
  MainChannel: 'errors.channels.main_channel',
  InvalidMember: 'errors.channels.invalid_member',
  UserNotFound: 'errors.channels.user_not_found',
  OwnDm: 'errors.channels.own_dm',
  NeedsAccount: 'errors.channels.needs_account',
  Blocked: 'errors.channels.blocked',
} as const;

export const MessageExceptionKeys = {
  UnsupportedKind: 'errors.messages.unsupported_kind',
  Empty: 'errors.messages.empty',
  TooLong: 'errors.messages.too_long',
  TooManyFromGuests: 'errors.messages.too_many_from_guests',
  ImagesNeedAccount: 'errors.messages.images_need_account',
  Muted: 'errors.messages.muted',
  Deleted: 'errors.messages.deleted',
} as const;

export const BotExceptionKeys = {
  NotFound: 'errors.bots.not_found',
  InvalidName: 'errors.bots.invalid_name',
  NameTaken: 'errors.bots.name_taken',
  NoScopes: 'errors.bots.no_scopes',
  TooMany: 'errors.bots.too_many',
  MissingScope: 'errors.bots.missing_scope',
  ScopeInUse: 'errors.bots.scope_in_use',
} as const;

export const WebhookExceptionKeys = {
  NotFound: 'errors.webhooks.not_found',
  InvalidUrl: 'errors.webhooks.invalid_url',
  PrivateAddress: 'errors.webhooks.private_address',
  NoEvents: 'errors.webhooks.no_events',
  TooMany: 'errors.webhooks.too_many',
  AdminsOnly: 'errors.webhooks.admins_only',
} as const;

export const ModerationExceptionKeys = {
  ActorNotFound: 'errors.moderation.actor_not_found',
  AdminTarget: 'errors.moderation.admin_target',
} as const;

export type ExceptionStatusKey =
  (typeof ExceptionStatusKeys)[keyof typeof ExceptionStatusKeys];

export type CommonExceptionKey =
  (typeof CommonExceptionKeys)[keyof typeof CommonExceptionKeys];

export type IdentityExceptionKey =
  (typeof IdentityExceptionKeys)[keyof typeof IdentityExceptionKeys];

export type ChannelExceptionKey =
  (typeof ChannelExceptionKeys)[keyof typeof ChannelExceptionKeys];

export type MessageExceptionKey =
  (typeof MessageExceptionKeys)[keyof typeof MessageExceptionKeys];

export type ModerationExceptionKey =
  (typeof ModerationExceptionKeys)[keyof typeof ModerationExceptionKeys];

export type BotExceptionKey =
  (typeof BotExceptionKeys)[keyof typeof BotExceptionKeys];

export type WebhookExceptionKey =
  (typeof WebhookExceptionKeys)[keyof typeof WebhookExceptionKeys];

export type ErrorKey =
  | ExceptionStatusKey
  | CommonExceptionKey
  | IdentityExceptionKey
  | ChannelExceptionKey
  | MessageExceptionKey
  | ModerationExceptionKey
  | BotExceptionKey
  | WebhookExceptionKey;

export const ERROR_KEYS: readonly ErrorKey[] = [
  ...Object.values(ExceptionStatusKeys),
  ...Object.values(CommonExceptionKeys),
  ...Object.values(IdentityExceptionKeys),
  ...Object.values(ChannelExceptionKeys),
  ...Object.values(MessageExceptionKeys),
  ...Object.values(ModerationExceptionKeys),
  ...Object.values(BotExceptionKeys),
  ...Object.values(WebhookExceptionKeys),
];
