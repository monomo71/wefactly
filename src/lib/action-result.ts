import { APIError } from "better-auth/api";

export type ActionResult = { ok: true } | { ok: false; message: string };

const messages: Record<string, string> = {
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: "Deze persoon hoort al bij de organisatie.",
  USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION: "Deze persoon is al uitgenodigd.",
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER: "Een organisatie heeft minimaal één eigenaar nodig.",
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER: "Een organisatie heeft minimaal één eigenaar nodig.",
  INVITATION_NOT_FOUND: "Deze uitnodiging is verlopen of al gebruikt.",
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "Deze uitnodiging is voor een ander e-mailadres.",
  TOO_MANY_ATTEMPTS: "Dit is al een paar keer gedaan. Probeer het over een uur opnieuw.",
  YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS: "Je hebt het maximale aantal organisaties bereikt.",
};

/** Voert een actie van better-auth uit en vertaalt verwachte fouten naar een melding. */
export async function runAuthAction(action: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await action();
    return { ok: true };
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    const code = error.body?.code ?? "";
    if (code in messages) return { ok: false, message: messages[code] };
    if (error.statusCode === 401 || error.statusCode === 403) {
      return { ok: false, message: "Je hebt hier geen rechten voor." };
    }
    return { ok: false, message: "Dat lukte niet. Probeer het opnieuw." };
  }
}
