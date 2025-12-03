import Client from "@/generated/client";
import { getSession, SessionData } from "@/lib/session";
import { IronSession } from "iron-session";

type AuthContext = "server" | "client" | "action" | "middleware";

class Auth {
  private client: Client;
  private context: AuthContext;
  private session?: IronSession<SessionData>;

  constructor(context: AuthContext, session?: IronSession<SessionData>) {
    const baseUrl = process.env.API_URL || "http://localhost:4000";
    this.context = context;
    this.session = session;

    this.client = new Client(baseUrl, {
      auth: async () => {
        if (this.session) {
          return this.session.accessToken;
        }
        return undefined;
      },
    });
  }
}
