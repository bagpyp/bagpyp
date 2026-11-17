/** @type {import("next").NextConfig} */
const nextConfig = {
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "s.gravatar.com"
			},
			{
				protocol: "https",
				hostname: "lh3.googleusercontent.com"
			}
		]
	},
	reactStrictMode: true,
	async redirects() {
		return [
			{
				source: "/guitar",
				destination: "/projects/guitar",
				permanent: true
			},
			{
				source: "/projects/guitar-major-triads",
				destination: "/projects/guitar",
				permanent: true
			},
			{
				source: "/projects/guitar",
				destination: "/projects/guitar/boxes/pentatonic",
				permanent: true
			},
			{
				source: "/projects/guitar/triads",
				destination: "/projects/guitar/triads/bykey",
				permanent: true
			}
		];
	}
};

module.exports = nextConfig;
