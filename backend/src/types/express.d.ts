declare global {
  namespace Express {
    interface Request {
      /** Oturum çerezindeki JWT doğrulandıktan sonra güvenlik işleyicisinin yazdığı kullanıcı kimliği. */
      userId?: string;
    }
  }
}

export {};
