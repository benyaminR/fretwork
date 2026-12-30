const { mixinJestEnvironment } = require("@stryker-mutator/jest-runner");
module.exports = mixinJestEnvironment(require(require("jest-expo/ios/jest-preset.js").testEnvironment));
