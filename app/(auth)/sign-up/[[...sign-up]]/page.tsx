import SignInPage from "../../sign-in/[[...sign-in]]/page";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; error?: string }> }) {
  const params = await searchParams;
  return <SignInPage searchParams={Promise.resolve({ ...params, mode: "sign-up" })} />;
}
