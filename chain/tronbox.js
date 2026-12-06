module.exports = {
  networks: {
    development: {
      privateKey: process.env.TRON_PRIVATE_KEY ||
        'da146374a75310b996da099ea1481ce8e340dc6b33a7a4a213aa815a479e9e',
      userFeePercentage: 100,
      feeLimit: 1_000_000_000,
      fullHost: process.env.TRON_FULL_HOST || 'http://127.0.0.1:9090',
      network_id: '9'
    },
    shasta: {
      privateKey: process.env.TRON_PRIVATE_KEY,
      userFeePercentage: 100,
      feeLimit: 1_000_000_000,
      fullHost: 'https://api.shasta.trongrid.io',
      network_id: '2'
    }
  },
  compilers: {
    solc: {
      version: '0.8.20',
      settings: {
        optimizer: { enabled: true, runs: 1 },
        viaIR: true
      }
    }
  }
};
