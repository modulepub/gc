// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../GCCExchange.sol";

/// @dev 仅用于测试升级流程：版本号变化 + 一个新函数，不参与生产部署
contract GCCExchangeV2Mock is GCCExchange {
    function version() external pure override returns (string memory) {
        return "2.0.0";
    }

    function ping() external pure returns (uint256) {
        return 42;
    }
}
