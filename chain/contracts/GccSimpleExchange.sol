// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20Minimal {
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

/// @title GCC 兑换（极简版）
/// @notice 只做一件事：收 USDT，按公价付 GCC。无代理、无质押、无分红、无投票、无目录。
///         换出的 GCC 必须由项目方先转入本合约作为库存。
contract GccSimpleExchange {
    uint256 private constant ONE = 1e6;

    IERC20Minimal public immutable gcc;
    IERC20Minimal public immutable usdt;
    address public immutable owner;

    /// @notice 公价：每 1 个 GCC 最小单位要多少 USDT 最小单位（1e6 = 1 GCC 换 1 USDT）
    uint256 public quote;
    /// @notice 累计换出的 GCC
    uint256 public sold;

    event QuoteSet(uint256 quote);
    event Bought(address indexed buyer, uint256 usdtIn, uint256 gccOut);
    event UsdtWithdrawn(address indexed to, uint256 amount);

    constructor(address gcc_, address usdt_, uint256 quote_) {
        require(gcc_ != address(0) && usdt_ != address(0) && quote_ > 0, "param");
        gcc = IERC20Minimal(gcc_);
        usdt = IERC20Minimal(usdt_);
        owner = msg.sender;
        quote = quote_;
    }

    /// @notice 用 USDT 换 GCC。调用前先对 USDT 做 approve(本合约)。
    function buy(uint256 usdtAmount) external returns (uint256 gccOutAmount) {
        require(usdtAmount > 0, "amount");
        gccOutAmount = (usdtAmount * ONE) / quote;
        require(gccOutAmount > 0, "price");
        require(usdt.transferFrom(msg.sender, address(this), usdtAmount), "usdt");
        require(gcc.transfer(msg.sender, gccOutAmount), "gcc");
        sold += gccOutAmount;
        emit Bought(msg.sender, usdtAmount, gccOutAmount);
    }

    /// @notice 改公价（只有部署者）
    function setQuote(uint256 quote_) external {
        require(msg.sender == owner, "owner");
        require(quote_ > 0, "price");
        quote = quote_;
        emit QuoteSet(quote_);
    }

    /// @notice 提取收到的 USDT（只有部署者）
    function withdrawUsdt(address to, uint256 amount) external {
        require(msg.sender == owner, "owner");
        require(usdt.transfer(to, amount), "usdt");
        emit UsdtWithdrawn(to, amount);
    }

    /// @notice 按当前公价试算能换多少 GCC
    function gccOut(uint256 usdtAmount) external view returns (uint256) {
        return (usdtAmount * ONE) / quote;
    }
}
