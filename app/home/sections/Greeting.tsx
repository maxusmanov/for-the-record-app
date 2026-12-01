import styles from "../home.module.css";

type GreetingProps = {
  // the display name from the profiles table
  name: string;
  username: string | null;
};

export default function Greeting({ name, username }: GreetingProps) {
  return (
    <section>
      <h1 className={styles.title}>hi, {name}</h1>
      {username && <p className={styles.username}>@{username}</p>}
    </section>
  );
}
