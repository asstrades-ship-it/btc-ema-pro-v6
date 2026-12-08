const templates={
 BULL_CALL:[['call','buy'],['call','sell']],
 BEAR_CALL:[['call','sell'],['call','buy']],
 BULL_PUT:[['put','buy'],['put','sell']],
 BEAR_PUT:[['put','sell'],['put','buy']],
 IRON_CONDOR:[['put','buy'],['put','sell'],['call','sell'],['call','buy']],
 CALL_BUTTERFLY:[['call','buy'],['call','sell',2],['call','buy']],
 LONG_STRADDLE:[['call','buy'],['put','buy']],
 SHORT_STRADDLE:[['call','sell'],['put','sell']],
 LONG_STRANGLE:[['put','buy'],['call','buy']],
 SHORT_STRANGLE:[['put','sell'],['call','sell']],
 CALL_CALENDAR:[['call','sell'],['call','buy']],
 PUT_CALENDAR:[['put','sell'],['put','buy']],
 CALL_DIAGONAL:[['call','sell'],['call','buy']],
 PUT_DIAGONAL:[['put','sell'],['put','buy']],
 PROTECTIVE_PUT:[['perpetual','buy'],['put','buy']],
 PROTECTIVE_CALL:[['perpetual','sell'],['call','buy']],
 LONG_COLLAR:[['perpetual','buy'],['put','buy'],['call','sell']],
 SHORT_COLLAR:[['perpetual','sell'],['call','buy'],['put','sell']],
 FUTURES_LONG:[['perpetual','buy']],FUTURES_SHORT:[['perpetual','sell']]
};
export {templates};
