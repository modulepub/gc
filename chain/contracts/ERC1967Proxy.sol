// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @dev 最小 ERC1967 代理。客户调用一律转发到实现；管理地址只允许调用升级函数。
/// 管理地址是一个 ProxyAdmin 合约，ProxyAdmin 的 owner 才是最终能签字的人。
contract ERC1967Proxy {
    // keccak256("eip1967.proxy.implementation") - 1
    bytes32 private constant _IMPLEMENTATION_SLOT =
        0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc;
    // keccak256("eip1967.proxy.admin") - 1
    bytes32 private constant _ADMIN_SLOT =
        0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103;

    event Upgraded(address indexed implementation);
    event AdminChanged(address previousAdmin, address newAdmin);

    constructor(address implementation_, address admin_, bytes memory data_) payable {
        require(implementation_ != address(0), "impl");
        require(admin_ != address(0), "admin");
        _setImplementation(implementation_);
        _setAdmin(admin_);
        if (data_.length != 0) {
            (bool ok, bytes memory ret) = implementation_.delegatecall(data_);
            if (!ok) _revert(ret);
        }
    }

    modifier onlyAdmin() {
        require(msg.sender == _getAdmin(), "admin");
        _;
    }

    function upgradeTo(address newImplementation) external onlyAdmin {
        _setImplementation(newImplementation);
    }

    function upgradeToAndCall(address newImplementation, bytes calldata data)
        external
        payable
        onlyAdmin
    {
        _setImplementation(newImplementation);
        if (data.length != 0) {
            (bool ok, bytes memory ret) = newImplementation.delegatecall(data);
            if (!ok) _revert(ret);
        }
    }

    function changeAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "admin");
        _setAdmin(newAdmin);
    }

    function admin() external view returns (address) {
        return _getAdmin();
    }

    function implementation() external view returns (address) {
        return _getImplementation();
    }

    fallback() external payable {
        require(msg.sender != _getAdmin(), "admin");
        _delegate(_getImplementation());
    }

    receive() external payable {
        require(msg.sender != _getAdmin(), "admin");
        _delegate(_getImplementation());
    }

    function _delegate(address impl) private {
        assembly {
            calldatacopy(0, 0, calldatasize())
            let result := delegatecall(gas(), impl, 0, calldatasize(), 0, 0)
            returndatacopy(0, 0, returndatasize())
            switch result
            case 0 { revert(0, returndatasize()) }
            default { return(0, returndatasize()) }
        }
    }

    function _setImplementation(address newImplementation) private {
        require(newImplementation.code.length != 0, "impl code");
        assembly {
            sstore(_IMPLEMENTATION_SLOT, newImplementation)
        }
        emit Upgraded(newImplementation);
    }

    function _setAdmin(address newAdmin) private {
        address previous = _getAdmin();
        assembly {
            sstore(_ADMIN_SLOT, newAdmin)
        }
        emit AdminChanged(previous, newAdmin);
    }

    function _getImplementation() private view returns (address impl) {
        assembly {
            impl := sload(_IMPLEMENTATION_SLOT)
        }
    }

    function _getAdmin() private view returns (address current) {
        assembly {
            current := sload(_ADMIN_SLOT)
        }
    }

    function _revert(bytes memory ret) private pure {
        assembly {
            revert(add(ret, 32), mload(ret))
        }
    }
}

/// @dev 兑换代理。构造时用三个地址拼出 initialize 调用，部署与初始化同一笔交易完成。
contract ExchangeProxy is ERC1967Proxy {
    constructor(
        address implementation_,
        address admin_,
        address gcc_,
        address usdt_,
        address founder_
    )
        ERC1967Proxy(
            implementation_,
            admin_,
            abi.encodeWithSignature(
                "initialize(address,address,address)",
                gcc_,
                usdt_,
                founder_
            )
        )
    {}
}

/// @dev 积分代理。构造时拼出 initialize(exchange, gcc)。
contract LedgerProxy is ERC1967Proxy {
    constructor(address implementation_, address admin_, address exchange_, address gcc_)
        ERC1967Proxy(
            implementation_,
            admin_,
            abi.encodeWithSignature("initialize(address,address)", exchange_, gcc_)
        )
    {}
}
