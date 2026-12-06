// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC1967Proxy {
    function upgradeTo(address newImplementation) external;
    function upgradeToAndCall(address newImplementation, bytes calldata data) external payable;
    function changeAdmin(address newAdmin) external;
    function admin() external view returns (address);
    function implementation() external view returns (address);
}

/// @dev 代理的管理合约。只有 owner 能换实现；owner 建议放专用冷钱包。
contract ProxyAdmin {
    address public owner;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    constructor(address owner_) {
        require(owner_ != address(0), "owner");
        owner = owner_;
        emit OwnershipTransferred(address(0), owner_);
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "owner");
        _;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function upgrade(IERC1967Proxy proxy, address implementation_) external onlyOwner {
        proxy.upgradeTo(implementation_);
    }

    function upgradeAndCall(
        IERC1967Proxy proxy,
        address implementation_,
        bytes calldata data
    ) external payable onlyOwner {
        proxy.upgradeToAndCall{ value: msg.value }(implementation_, data);
    }

    function changeProxyAdmin(IERC1967Proxy proxy, address newAdmin) external onlyOwner {
        proxy.changeAdmin(newAdmin);
    }

    function getProxyImplementation(IERC1967Proxy proxy) external view returns (address) {
        return proxy.implementation();
    }

    function getProxyAdmin(IERC1967Proxy proxy) external view returns (address) {
        return proxy.admin();
    }
}
