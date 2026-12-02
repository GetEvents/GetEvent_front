import JoinOnlineCard from "./JoinOnlineCard";

// Accès à un événement en ligne, dans la colonne billetterie (fond sombre).
const meta = {
  title: "Events/JoinOnlineCard",
  component: JoinOnlineCard,
  parameters: { layout: "centered" },
  decorators: [
    (Story: () => React.JSX.Element) => (
      <div
        style={{
          width: 360,
          padding: 22,
          borderRadius: 16,
          background: "var(--ge-night)",
        }}
      >
        <Story />
      </div>
    ),
  ],
  args: {
    url: "https://meet.google.com/abc-defg-hij",
    status: "upcoming",
    startLabel: "sam. 12 déc. à 18:00",
  },
};

export default meta;

export const AVenir = {};

export const EnDirect = { args: { status: "live" } };

export const Termine = { args: { status: "ended" } };

export const LienLong = {
  args: {
    url: "https://us06web.zoom.us/j/81234567890?pwd=AbCdEfGhIjKlMnOpQrStUvWxYz",
  },
};
